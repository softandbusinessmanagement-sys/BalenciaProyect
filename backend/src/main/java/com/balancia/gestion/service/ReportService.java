package com.balancia.gestion.service;

import com.balancia.gestion.model.AccountingVoucher;
import com.balancia.gestion.model.AuditEvent;
import com.balancia.gestion.model.Empresa;
import com.balancia.gestion.model.TaxDeclaration;
import com.balancia.gestion.repository.AccountingVoucherRepository;
import com.balancia.gestion.repository.AuditEventRepository;
import com.balancia.gestion.repository.EmpresaRepository;
import com.balancia.gestion.repository.TaxDeclarationRepository;
import com.balancia.gestion.security.CompanyAuthorizationService;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

@Service
public class ReportService {

    private static final Pattern PERIOD_PATTERN = Pattern.compile("\\d{4}-(0[1-9]|1[0-2])");

    private final AccountingVoucherRepository voucherRepository;
    private final TaxDeclarationRepository declarationRepository;
    private final EmpresaRepository empresaRepository;
    private final CompanyAuthorizationService companyAuthorizationService;
    private final AuditEventRepository auditEventRepository;

    public ReportService(
        AccountingVoucherRepository voucherRepository,
        TaxDeclarationRepository declarationRepository,
        EmpresaRepository empresaRepository,
        CompanyAuthorizationService companyAuthorizationService,
        AuditEventRepository auditEventRepository
    ) {
        this.voucherRepository = voucherRepository;
        this.declarationRepository = declarationRepository;
        this.empresaRepository = empresaRepository;
        this.companyAuthorizationService = companyAuthorizationService;
        this.auditEventRepository = auditEventRepository;
    }

    public String exportVouchersCsv(Authentication actor, String companyRuc, String period) {
        List<String> scopedRucs = resolveScope(actor, companyRuc);
        String normalizedPeriod = normalizePeriod(period);
        List<AccountingVoucher> vouchers = scopedRucs.isEmpty()
            ? List.of()
            : voucherRepository.findAllByCompanyRucInOrderByCreatedAtDesc(scopedRucs).stream()
                .filter(voucher -> normalizedPeriod == null || normalizedPeriod.equals(voucher.getPeriod()))
                .toList();
        Map<String, String> companyNames = companyNames(scopedRucs);

        StringBuilder csv = new StringBuilder("\uFEFF");
        csv.append("ID,Empresa,RUC Empresa,Período,Operación,Tipo Documento,Serie,Número,Fecha Emisión,RUC Contraparte,Moneda,Subtotal,IGV,Total,Estado Validación,ID Origen,Lote,Línea Origen,Registrado Por,Registrado El\n");
        for (AccountingVoucher voucher : vouchers) {
            csv.append(voucher.getId()).append(',')
                .append(escape(companyNames.getOrDefault(voucher.getCompanyRuc(), voucher.getCompanyRuc()))).append(',')
                .append(escape(voucher.getCompanyRuc())).append(',')
                .append(escape(voucher.getPeriod())).append(',')
                .append(escape(voucher.getVoucherType())).append(',')
                .append(escape(voucher.getDocumentType())).append(',')
                .append(escape(voucher.getSeries())).append(',')
                .append(escape(voucher.getDocumentNumber())).append(',')
                .append(voucher.getIssueDate()).append(',')
                .append(escape(voucher.getCounterpartyRuc())).append(',')
                .append(escape(voucher.getCurrency())).append(',')
                .append(voucher.getSubtotal().toPlainString()).append(',')
                .append(voucher.getTaxAmount().toPlainString()).append(',')
                .append(voucher.getTotalAmount().toPlainString()).append(',')
                .append(escape(voucher.getValidationStatus())).append(',')
                .append(escape(voucher.getOriginId())).append(',')
                .append(voucher.getImportBatchId()).append(',')
                .append(voucher.getSourceLineNumber()).append(',')
                .append(escape(voucher.getCreatedBy())).append(',')
                .append(voucher.getCreatedAt()).append('\n');
        }

        recordAudit(actor, "COMPROBANTES", "REPORTE_COMPROBANTES_EXPORTADO",
            "periodo=" + (normalizedPeriod == null ? "TODOS" : normalizedPeriod) + ";filas=" + vouchers.size());
        return csv.toString();
    }

    public String exportDeclarationsCsv(Authentication actor, String companyRuc) {
        List<String> scopedRucs = resolveScope(actor, companyRuc);
        List<TaxDeclaration> declarations = scopedRucs.isEmpty()
            ? List.of()
            : declarationRepository.findAllByCompanyRucInOrderByCreatedAtDesc(scopedRucs);
        Map<String, String> companyNames = companyNames(scopedRucs);

        StringBuilder csv = new StringBuilder("\uFEFF");
        csv.append("ID,Empresa,RUC Empresa,Período,Tipo,Estado,Versión Actual,Preparada Por,Creada,Actualizada\n");
        for (TaxDeclaration declaration : declarations) {
            csv.append(declaration.getId()).append(',')
                .append(escape(companyNames.getOrDefault(declaration.getCompanyRuc(), declaration.getCompanyRuc()))).append(',')
                .append(escape(declaration.getCompanyRuc())).append(',')
                .append(escape(declaration.getPeriod())).append(',')
                .append(escape(declaration.getDeclarationType())).append(',')
                .append(escape(declaration.getStatus())).append(',')
                .append(declaration.getCurrentVersion()).append(',')
                .append(escape(declaration.getPreparedBy())).append(',')
                .append(declaration.getCreatedAt()).append(',')
                .append(declaration.getUpdatedAt()).append('\n');
        }

        recordAudit(actor, "DECLARACIONES", "REPORTE_DECLARACIONES_EXPORTADO",
            "filas=" + declarations.size());
        return csv.toString();
    }

    private List<String> resolveScope(Authentication actor, String requestedCompanyRuc) {
        List<String> accessible = companyAuthorizationService.findAccessibleCompanyRucs(actor);
        if (requestedCompanyRuc == null || requestedCompanyRuc.isBlank()) {
            return accessible;
        }
        String trimmed = requestedCompanyRuc.trim();
        if (!accessible.contains(trimmed)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "No se encontró la empresa indicada.");
        }
        return List.of(trimmed);
    }

    private Map<String, String> companyNames(List<String> companyRucs) {
        if (companyRucs.isEmpty()) {
            return Map.of();
        }
        return empresaRepository.findAllByRucInOrderByRucAsc(companyRucs).stream()
            .collect(Collectors.toMap(Empresa::getRuc, Empresa::getName, (first, second) -> first));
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

    private void recordAudit(Authentication actor, String entityType, String operation, String afterValues) {
        auditEventRepository.save(new AuditEvent(
            actor.getName(), null, "REPORTE", entityType, operation, null, afterValues
        ));
    }

    private static String escape(String value) {
        if (value == null || value.isEmpty()) {
            return "";
        }
        if (value.contains(",") || value.contains("\"") || value.contains("\n") || value.contains("\r")) {
            return '"' + value.replace("\"", "\"\"") + '"';
        }
        return value;
    }
}
