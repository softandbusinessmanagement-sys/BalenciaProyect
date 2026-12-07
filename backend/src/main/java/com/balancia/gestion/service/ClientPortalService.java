package com.balancia.gestion.service;

import com.balancia.gestion.api.ClientPortalDtos.ClientCompanySummary;
import com.balancia.gestion.api.ClientPortalDtos.ClientDeclarationItem;
import com.balancia.gestion.api.ClientPortalDtos.ClientMetrics;
import com.balancia.gestion.api.ClientPortalDtos.ClientObligationItem;
import com.balancia.gestion.api.ClientPortalDtos.ClientPortalResponse;
import com.balancia.gestion.api.ClientPortalDtos.ClientVoucherItem;
import com.balancia.gestion.model.AccountingVoucher;
import com.balancia.gestion.model.AuditEvent;
import com.balancia.gestion.model.DeclarationFiling;
import com.balancia.gestion.model.Empresa;
import com.balancia.gestion.model.ValidationFinding;
import com.balancia.gestion.model.VoucherResolution;
import com.balancia.gestion.repository.AccountingVoucherRepository;
import com.balancia.gestion.repository.AuditEventRepository;
import com.balancia.gestion.repository.DeclarationFilingRepository;
import com.balancia.gestion.repository.TaxDeclarationRepository;
import com.balancia.gestion.repository.ValidationFindingRepository;
import com.balancia.gestion.repository.VoucherResolutionRepository;
import com.balancia.gestion.security.CompanyAuthorizationService;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

@Service
public class ClientPortalService {

    private static final Pattern PERIOD_PATTERN = Pattern.compile("\\d{4}-(0[1-9]|1[0-2])");
    private static final Set<String> PUBLISHED_DECLARATION_STATUSES = Set.of("APROBADA", "PRESENTADA");

    private final CompanyAuthorizationService authorizationService;
    private final AccountingVoucherRepository voucherRepository;
    private final ValidationFindingRepository findingRepository;
    private final VoucherResolutionRepository resolutionRepository;
    private final TaxDeclarationRepository declarationRepository;
    private final DeclarationFilingRepository filingRepository;
    private final AuditEventRepository auditEventRepository;

    public ClientPortalService(
        CompanyAuthorizationService authorizationService,
        AccountingVoucherRepository voucherRepository,
        ValidationFindingRepository findingRepository,
        VoucherResolutionRepository resolutionRepository,
        TaxDeclarationRepository declarationRepository,
        DeclarationFilingRepository filingRepository,
        AuditEventRepository auditEventRepository
    ) {
        this.authorizationService = authorizationService;
        this.voucherRepository = voucherRepository;
        this.findingRepository = findingRepository;
        this.resolutionRepository = resolutionRepository;
        this.declarationRepository = declarationRepository;
        this.filingRepository = filingRepository;
        this.auditEventRepository = auditEventRepository;
    }

    @Transactional(readOnly = true)
    public ClientPortalResponse getSummary(Authentication actor, String period) {
        Empresa company = resolveClientCompany(actor);
        String normalizedPeriod = normalizePeriod(period);

        List<AccountingVoucher> vouchers = voucherRepository
            .findAllByCompanyRucInOrderByCreatedAtDesc(List.of(company.getRuc()))
            .stream()
            .filter(voucher -> normalizedPeriod == null || normalizedPeriod.equals(voucher.getPeriod()))
            .toList();

        Set<Long> resolvedFindingIds = findResolvedFindingIds(vouchers);
        Map<Long, List<ValidationFinding>> findingsByVoucher = findFindingsByVoucher(vouchers);

        List<ClientVoucherItem> voucherItems = vouchers.stream()
            .map(voucher -> {
                List<ValidationFinding> findings = findingsByVoucher.getOrDefault(voucher.getId(), List.of());
                boolean allHandled = findings.isEmpty()
                    || findings.stream().allMatch(f -> resolvedFindingIds.contains(f.getId()));
                String operationalStatus = allHandled ? "Verificado" : "En revisión del estudio";
                return new ClientVoucherItem(
                    voucher.getId(),
                    voucher.getPeriod(),
                    voucher.getVoucherType(),
                    voucher.getCounterpartyRuc(),
                    voucher.getDocumentType(),
                    voucher.getSeries(),
                    voucher.getDocumentNumber(),
                    voucher.getIssueDate(),
                    voucher.getCurrency(),
                    voucher.getSubtotal(),
                    voucher.getTaxAmount(),
                    voucher.getTotalAmount(),
                    operationalStatus
                );
            })
            .toList();

        List<ClientDeclarationItem> publishedDeclarations = declarationRepository
            .findAllByCompanyRucInOrderByCreatedAtDesc(List.of(company.getRuc()))
            .stream()
            .filter(decl -> PUBLISHED_DECLARATION_STATUSES.contains(decl.getStatus()))
            .filter(decl -> normalizedPeriod == null || normalizedPeriod.equals(decl.getPeriod()))
            .map(decl -> {
                DeclarationFiling filing = filingRepository
                    .findFirstByDeclarationIdOrderByCreatedAtDesc(decl.getId())
                    .orElse(null);
                return new ClientDeclarationItem(
                    decl.getId(),
                    decl.getPeriod(),
                    decl.getDeclarationType(),
                    decl.getStatus(),
                    filing != null ? filing.getOfficialReference() : null,
                    filing != null ? filing.getPresentedAt() : null,
                    filing != null ? filing.getEvidenceReference() : null,
                    decl.getUpdatedAt()
                );
            })
            .toList();

        int verifiedCount = (int) voucherItems.stream()
            .filter(item -> "Verificado".equals(item.operationalStatus()))
            .count();
        BigDecimal salesPen = sumByTypeAndCurrency(voucherItems, "VENTA", "PEN");
        BigDecimal purchasesPen = sumByTypeAndCurrency(voucherItems, "COMPRA", "PEN");

        int lastDigit = Character.getNumericValue(company.getRuc().charAt(company.getRuc().length() - 1));
        List<ClientObligationItem> obligations = buildSchedule(company, lastDigit, publishedDeclarations);

        return new ClientPortalResponse(
            new ClientCompanySummary(
                company.getRuc(), company.getName(), company.getRegime(), company.getDue(), lastDigit
            ),
            new ClientMetrics(
                voucherItems.size(),
                verifiedCount,
                voucherItems.size() - verifiedCount,
                salesPen,
                purchasesPen,
                publishedDeclarations.size()
            ),
            voucherItems,
            publishedDeclarations,
            obligations
        );
    }

    @Transactional
    public String exportCsvReport(Authentication actor, String period) {
        ClientPortalResponse summary = getSummary(actor, period);
        StringBuilder csv = new StringBuilder("\uFEFF");
        csv.append("RUC Empresa,Razón Social,Período,Operación,Tipo Documento,Serie,Número,Fecha Emisión,RUC Contraparte,Moneda,Subtotal,IGV,Total,Estado Operativo\n");
        for (ClientVoucherItem item : summary.vouchers()) {
            csv.append(escapeCsv(summary.company().ruc())).append(',')
                .append(escapeCsv(summary.company().name())).append(',')
                .append(escapeCsv(item.period())).append(',')
                .append(escapeCsv(item.voucherType())).append(',')
                .append(escapeCsv(item.documentType())).append(',')
                .append(escapeCsv(item.series())).append(',')
                .append(escapeCsv(item.documentNumber())).append(',')
                .append(item.issueDate()).append(',')
                .append(escapeCsv(item.counterpartyRuc())).append(',')
                .append(escapeCsv(item.currency())).append(',')
                .append(item.subtotal().toPlainString()).append(',')
                .append(item.tax().toPlainString()).append(',')
                .append(item.total().toPlainString()).append(',')
                .append(escapeCsv(item.operationalStatus())).append('\n');
        }

        auditEventRepository.save(new AuditEvent(
            actor.getName(),
            summary.company().ruc(),
            "PORTAL_CLIENTE",
            summary.company().ruc(),
            "REPORTE_CLIENTE_EXPORTADO",
            null,
            "formato=CSV_EXCEL;periodo=" + (period == null || period.isBlank() ? "TODOS" : period.trim())
                + ";comprobantes=" + summary.vouchers().size()
        ));
        return csv.toString();
    }

    private Empresa resolveClientCompany(Authentication actor) {
        List<Empresa> companies = authorizationService.findAccessibleCompanies(actor);
        if (companies.isEmpty()) {
            throw new ResponseStatusException(
                HttpStatus.NOT_FOUND,
                "No se encontró una empresa vinculada a esta cuenta."
            );
        }
        return companies.getFirst();
    }

    private String normalizePeriod(String period) {
        if (period == null || period.isBlank()) {
            return null;
        }
        String trimmed = period.trim();
        if (!PERIOD_PATTERN.matcher(trimmed).matches()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "El periodo debe tener formato AAAA-MM.");
        }
        return trimmed;
    }

    private Map<Long, List<ValidationFinding>> findFindingsByVoucher(List<AccountingVoucher> vouchers) {
        if (vouchers.isEmpty()) {
            return Map.of();
        }
        List<Long> ids = vouchers.stream().map(AccountingVoucher::getId).toList();
        return findingRepository.findAllByVoucherIdInOrderByCreatedAtAsc(ids).stream()
            .collect(Collectors.groupingBy(ValidationFinding::getVoucherId));
    }

    private Set<Long> findResolvedFindingIds(List<AccountingVoucher> vouchers) {
        if (vouchers.isEmpty()) {
            return Set.of();
        }
        List<Long> voucherIds = vouchers.stream().map(AccountingVoucher::getId).toList();
        List<Long> findingIds = findingRepository.findAllByVoucherIdInOrderByCreatedAtAsc(voucherIds).stream()
            .map(ValidationFinding::getId)
            .toList();
        if (findingIds.isEmpty()) {
            return Set.of();
        }
        return resolutionRepository.findAllByFindingIdInOrderByCreatedAtAsc(findingIds).stream()
            .map(VoucherResolution::getFindingId)
            .collect(Collectors.toSet());
    }

    private static BigDecimal sumByTypeAndCurrency(
        List<ClientVoucherItem> items,
        String voucherType,
        String currency
    ) {
        return items.stream()
            .filter(item -> voucherType.equals(item.voucherType()) && currency.equals(item.currency()))
            .map(ClientVoucherItem::total)
            .reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    private static List<ClientObligationItem> buildSchedule(
        Empresa company,
        int lastDigit,
        List<ClientDeclarationItem> declarations
    ) {
        boolean decPresented = declarations.stream()
            .anyMatch(d -> "2026-12".equals(d.period()) && "PRESENTADA".equals(d.status()));
        boolean novPresented = declarations.stream()
            .anyMatch(d -> "2026-11".equals(d.period()) && "PRESENTADA".equals(d.status()));
        return List.of(
            new ClientObligationItem(
                "PDT-621",
                "Declaración Mensual IGV - Renta (" + company.getRegime() + ")",
                "2026-12",
                company.getDue() + " · Cronograma dígito " + lastDigit,
                decPresented ? "Presentada" : "Próximo vencimiento"
            ),
            new ClientObligationItem(
                "SIRE-RVIE-RCE",
                " Propuesta SIRE Compras y Ventas Electrónicas",
                "2026-12",
                "Previo al " + company.getDue(),
                "En conciliación por el estudio"
            ),
            new ClientObligationItem(
                "PDT-621-ANT",
                "Declaración Mensual IGV - Renta",
                "2026-11",
                "Periodo cerrado",
                novPresented ? "Presentada con constancia" : "Registrada"
            )
        );
    }

    private static String escapeCsv(String raw) {
        if (raw == null) {
            return "";
        }
        if (raw.contains(",") || raw.contains("\"") || raw.contains("\n")) {
            return "\"" + raw.replace("\"", "\"\"") + "\"";
        }
        return raw;
    }
}
