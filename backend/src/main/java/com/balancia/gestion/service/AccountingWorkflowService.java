package com.balancia.gestion.service;

import com.balancia.gestion.api.AccountingWorkflowDtos.ApprovalResponse;
import com.balancia.gestion.api.AccountingWorkflowDtos.AuditResponse;
import com.balancia.gestion.api.AccountingWorkflowDtos.DeclarationResponse;
import com.balancia.gestion.api.AccountingWorkflowDtos.DeclarationVersionResponse;
import com.balancia.gestion.api.AccountingWorkflowDtos.FilingResponse;
import com.balancia.gestion.api.AccountingWorkflowDtos.FindingResponse;
import com.balancia.gestion.api.AccountingWorkflowDtos.ImportCsvExport;
import com.balancia.gestion.api.AccountingWorkflowDtos.ImportResponse;
import com.balancia.gestion.api.AccountingWorkflowDtos.ImportHistoryResponse;
import com.balancia.gestion.api.AccountingWorkflowDtos.ResolutionResponse;
import com.balancia.gestion.api.AccountingWorkflowDtos.SourceInfo;
import com.balancia.gestion.api.AccountingWorkflowDtos.VoucherResponse;
import com.balancia.gestion.model.AccountingVoucher;
import com.balancia.gestion.model.AuditEvent;
import com.balancia.gestion.model.DeclarationApproval;
import com.balancia.gestion.model.DeclarationFiling;
import com.balancia.gestion.model.DeclarationVersion;
import com.balancia.gestion.model.ImportBatch;
import com.balancia.gestion.model.TaxDeclaration;
import com.balancia.gestion.model.UserAccount;
import com.balancia.gestion.model.ValidationFinding;
import com.balancia.gestion.model.ValidationRuleVersion;
import com.balancia.gestion.model.ValidationRun;
import com.balancia.gestion.model.VoucherResolution;
import com.balancia.gestion.repository.AccountingVoucherRepository;
import com.balancia.gestion.repository.AuditEventRepository;
import com.balancia.gestion.repository.DeclarationApprovalRepository;
import com.balancia.gestion.repository.DeclarationFilingRepository;
import com.balancia.gestion.repository.DeclarationVersionRepository;
import com.balancia.gestion.repository.ImportBatchRepository;
import com.balancia.gestion.repository.TaxDeclarationRepository;
import com.balancia.gestion.repository.ValidationFindingRepository;
import com.balancia.gestion.repository.ValidationRuleVersionRepository;
import com.balancia.gestion.repository.ValidationRunRepository;
import com.balancia.gestion.repository.VoucherResolutionRepository;
import com.balancia.gestion.repository.EmpresaRepository;
import com.balancia.gestion.security.CompanyAuthorizationService;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.ByteBuffer;
import java.nio.charset.CharacterCodingException;
import java.nio.charset.CodingErrorAction;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

import static com.balancia.gestion.api.AccountingWorkflowDtos.*;

@Service
public class AccountingWorkflowService {

    private static final int MAX_IMPORT_BYTES = 2 * 1024 * 1024;
    private static final int MAX_DECLARATION_BYTES = 100_000;
    private static final Pattern PERIOD_PATTERN = Pattern.compile("\\d{4}-(0[1-9]|1[0-2])");
    private static final List<String> CSV_HEADERS = List.of(
        "operation_type", "period", "counterparty_ruc", "document_type", "series",
        "document_number", "issue_date", "currency", "subtotal", "tax", "total", "origin_id"
    );
    private static final Set<String> INTERNAL_ROLES = Set.of("ROLE_ADMIN", "ROLE_OPERATOR");

    private final ImportBatchRepository importBatchRepository;
    private final AccountingVoucherRepository voucherRepository;
    private final ValidationRuleVersionRepository ruleRepository;
    private final ValidationRunRepository validationRunRepository;
    private final ValidationFindingRepository findingRepository;
    private final VoucherResolutionRepository resolutionRepository;
    private final TaxDeclarationRepository declarationRepository;
    private final DeclarationVersionRepository declarationVersionRepository;
    private final DeclarationApprovalRepository approvalRepository;
    private final DeclarationFilingRepository filingRepository;
    private final AuditEventRepository auditRepository;
    private final EmpresaRepository empresaRepository;
    private final CompanyAuthorizationService companyAuthorizationService;
    private final ObjectMapper objectMapper = new ObjectMapper();

    public AccountingWorkflowService(
        ImportBatchRepository importBatchRepository,
        AccountingVoucherRepository voucherRepository,
        ValidationRuleVersionRepository ruleRepository,
        ValidationRunRepository validationRunRepository,
        ValidationFindingRepository findingRepository,
        VoucherResolutionRepository resolutionRepository,
        TaxDeclarationRepository declarationRepository,
        DeclarationVersionRepository declarationVersionRepository,
        DeclarationApprovalRepository approvalRepository,
        DeclarationFilingRepository filingRepository,
        AuditEventRepository auditRepository,
        EmpresaRepository empresaRepository,
        CompanyAuthorizationService companyAuthorizationService
    ) {
        this.importBatchRepository = importBatchRepository;
        this.voucherRepository = voucherRepository;
        this.ruleRepository = ruleRepository;
        this.validationRunRepository = validationRunRepository;
        this.findingRepository = findingRepository;
        this.resolutionRepository = resolutionRepository;
        this.declarationRepository = declarationRepository;
        this.declarationVersionRepository = declarationVersionRepository;
        this.approvalRepository = approvalRepository;
        this.filingRepository = filingRepository;
        this.auditRepository = auditRepository;
        this.empresaRepository = empresaRepository;
        this.companyAuthorizationService = companyAuthorizationService;
    }

    @Transactional
    public ImportResponse importCsv(String companyRuc, MultipartFile file, Authentication actor) {
        requireRole(actor, "ROLE_OPERATOR");
        requireCompany(actor, companyRuc);
        if (file == null || file.isEmpty()) {
            throw badRequest("Seleccione un archivo CSV no vacío.");
        }
        if (file.getSize() > MAX_IMPORT_BYTES) {
            throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE, "El CSV supera el límite de 2 MiB.");
        }
        String filename = safeFilename(file.getOriginalFilename());
        String mediaType = file.getContentType() == null ? "" : file.getContentType().toLowerCase();
        if (!filename.toLowerCase().endsWith(".csv")
            || !(mediaType.equals("text/csv") || mediaType.equals("application/csv")
            || mediaType.equals("application/vnd.ms-excel") || mediaType.equals("application/octet-stream"))) {
            throw badRequest("Solo se admite un archivo CSV UTF-8.");
        }

        byte[] content;
        String decoded;
        try {
            content = file.getBytes();
            decoded = StandardCharsets.UTF_8.newDecoder()
                .onMalformedInput(CodingErrorAction.REPORT)
                .onUnmappableCharacter(CodingErrorAction.REPORT)
                .decode(ByteBuffer.wrap(content))
                .toString();
        } catch (IOException exception) {
            throw badRequest("El archivo no contiene texto UTF-8 válido.");
        }
        if (decoded.startsWith("\uFEFF")) {
            decoded = decoded.substring(1);
        }
        List<String> lines = decoded.lines().toList();
        if (lines.size() < 2) {
            throw badRequest("El archivo debe contener encabezados y al menos una fila.");
        }
        Map<String, Integer> headerPositions = parseHeaders(lines.getFirst());
        List<List<String>> rows = new ArrayList<>();
        for (int index = 1; index < lines.size(); index++) {
            if (!lines.get(index).isBlank()) {
                rows.add(parseCsvLine(lines.get(index)));
            }
        }
        if (rows.isEmpty()) {
            throw badRequest("El archivo no contiene filas para importar.");
        }

        String batchPeriod = value(rows.getFirst(), headerPositions, "period");
        if (!PERIOD_PATTERN.matcher(batchPeriod).matches()) {
            throw badRequest("El primer periodo debe tener formato AAAA-MM.");
        }

        ImportBatch batch = importBatchRepository.save(new ImportBatch(
            companyRuc, batchPeriod, filename, sha256(content), "PROCESSING", actor.getName()
        ));
        List<String> errors = new ArrayList<>();
        List<AccountingVoucher> insertedVouchers = new ArrayList<>();
        int skipped = 0;
        int rejected = 0;

        List<ValidationRuleVersion> activeRules = activeRules();
        String rulesetVersion = activeRules.stream()
            .map(rule -> rule.getRuleCode() + ":v" + rule.getVersion())
            .collect(Collectors.joining(","));
        ValidationRun run = null;

        for (int index = 0; index < rows.size(); index++) {
            List<String> row = rows.get(index);
            int sourceLine = index + 2;
            try {
                VoucherInput input = parseVoucherRow(row, headerPositions, sourceLine);
                if (!batchPeriod.equals(input.period())) {
                    throw new IllegalArgumentException("La fila pertenece a otro periodo que el lote.");
                }
                String identity = businessIdentity(companyRuc, input);
                if ((input.originId() != null
                        && voucherRepository.existsByCompanyRucAndOriginId(companyRuc, input.originId()))
                    || voucherRepository.existsByBusinessIdentity(identity)) {
                    skipped++;
                    continue;
                }
                if (run == null) {
                    run = validationRunRepository.save(new ValidationRun(
                        companyRuc, batchPeriod, batch.getId(), "IMPORTACION_MANUAL",
                        rulesetVersion, actor.getName()
                    ));
                }
                AccountingVoucher voucher = voucherRepository.saveAndFlush(new AccountingVoucher(
                    companyRuc,
                    input.period(),
                    input.voucherType(),
                    input.counterpartyRuc(),
                    input.documentType(),
                    input.series(),
                    input.documentNumber(),
                    input.issueDate(),
                    input.currency(),
                    input.subtotal(),
                    input.tax(),
                    input.total(),
                    input.originId(),
                    identity,
                    batch.getId(),
                    sourceLine,
                    sourcePayload(lines.get(sourceLine - 1)),
                    actor.getName()
                ));
                evaluateVoucher(voucher, run, activeRules);
                insertedVouchers.add(voucher);
            } catch (IllegalArgumentException exception) {
                rejected++;
                if (errors.size() < 20) {
                    errors.add("Fila " + sourceLine + ": " + exception.getMessage());
                } else if (errors.size() == 20) {
                    errors.add("Se omitieron errores adicionales; total de filas rechazadas: " + (rejected + 1) + ".");
                }
            }
        }
        int processed = rows.size();
        batch.complete(processed, insertedVouchers.size(), skipped, rejected, errors);
        importBatchRepository.save(batch);
        recordAudit(actor.getName(), companyRuc, "IMPORTACION", batch.getId().toString(),
            "IMPORTACION_CREADA", null,
            "estado=" + batch.getStatus() + ";procesados=" + processed
                + ";insertados=" + insertedVouchers.size() + ";omitidos=" + skipped
                + ";rechazados=" + rejected);

        return new ImportResponse(
            batch.getId(), companyRuc, batchPeriod, batch.getStatus(), processed,
            insertedVouchers.size(), skipped, rejected, List.copyOf(errors),
            voucherResponses(insertedVouchers)
        );
    }

    @Transactional(readOnly = true)
    public List<ImportHistoryResponse> listImportHistory(
        Authentication actor,
        String companyRuc,
        String period
    ) {
        requireInternalRole(actor);
        List<String> scopedCompanies = companyAuthorizationService.findAccessibleCompanyRucs(actor);
        if (companyRuc != null && !companyRuc.isBlank()) {
            requireCompany(actor, companyRuc);
            scopedCompanies = List.of(companyRuc);
        }
        if (scopedCompanies.isEmpty()) {
            return List.of();
        }
        if (period != null && !period.isBlank()) {
            validatePeriod(period);
        }
        return importBatchRepository.findAllByCompanyRucInOrderByCreatedAtDesc(scopedCompanies).stream()
            .filter(batch -> period == null || period.isBlank() || period.equals(batch.getPeriod()))
            .limit(100)
            .map(batch -> new ImportHistoryResponse(
                batch.getId(), batch.getCompanyRuc(), batch.getPeriod(), batch.getStatus(), batch.getOrigin(),
                batch.getSourceFilename(), batch.getSourceSha256(), batch.getProcessedCount(),
                batch.getInsertedCount(), batch.getSkippedCount(), batch.getRejectedCount(),
                batch.getErrorSummary().isBlank() ? List.of() : batch.getErrorSummary().lines().toList(),
                batch.getSubmittedBy(), batch.getCreatedAt()
            ))
            .toList();
    }

    @Transactional(readOnly = true)
    public List<VoucherResponse> listVouchers(
        Authentication actor,
        String companyRuc,
        String period
    ) {
        requireInternalRole(actor);
        List<String> scopedCompanies = companyAuthorizationService.findAccessibleCompanyRucs(actor);
        if (companyRuc != null && !companyRuc.isBlank()) {
            requireCompany(actor, companyRuc);
            scopedCompanies = List.of(companyRuc);
        }
        if (scopedCompanies.isEmpty()) {
            return List.of();
        }
        List<AccountingVoucher> vouchers = voucherRepository.findAllByCompanyRucInOrderByCreatedAtDesc(scopedCompanies);
        if (period != null && !period.isBlank()) {
            validatePeriod(period);
            vouchers = vouchers.stream().filter(voucher -> period.equals(voucher.getPeriod())).toList();
        }
        return voucherResponses(vouchers);
    }

    @Transactional(readOnly = true)
    public VoucherResponse getVoucher(Long id, Authentication actor) {
        requireInternalRole(actor);
        AccountingVoucher voucher = voucherRepository.findById(id)
            .orElseThrow(() -> notFound("No se encontró el comprobante."));
        requireCompany(actor, voucher.getCompanyRuc());
        return voucherResponses(List.of(voucher)).getFirst();
    }

    @Transactional
    public VoucherResponse rerunValidation(Long voucherId, Authentication actor) {
        requireRole(actor, "ROLE_OPERATOR");
        AccountingVoucher voucher = voucherRepository.findById(voucherId)
            .orElseThrow(() -> notFound("No se encontró el comprobante."));
        requireCompany(actor, voucher.getCompanyRuc());
        List<ValidationRuleVersion> rules = activeRules();
        String rulesetVersion = rules.stream()
            .map(rule -> rule.getRuleCode() + ":v" + rule.getVersion())
            .collect(Collectors.joining(","));
        ValidationRun run = validationRunRepository.save(new ValidationRun(
            voucher.getCompanyRuc(), voucher.getPeriod(), null, "REVALIDACION_MANUAL",
            rulesetVersion, actor.getName()
        ));
        String previousStatus = voucher.getValidationStatus();
        evaluateVoucher(voucher, run, rules);
        recordAudit(actor.getName(), voucher.getCompanyRuc(), "COMPROBANTE", voucher.getId().toString(),
            "VALIDACION_REEJECUTADA", "estado=" + previousStatus,
            "reglas=" + rulesetVersion);
        return voucherResponses(List.of(voucherRepository.findById(voucherId).orElseThrow())).getFirst();
    }

    @Transactional
    public ResolutionResponse resolveFinding(
        Long voucherId,
        Long findingId,
        String decision,
        String reason,
        String evidenceReference,
        Authentication actor
    ) {
        requireRole(actor, "ROLE_OPERATOR");
        AccountingVoucher voucher = voucherRepository.findById(voucherId)
            .orElseThrow(() -> notFound("No se encontró el comprobante."));
        requireCompany(actor, voucher.getCompanyRuc());
        ValidationFinding finding = findingRepository.findById(findingId)
            .filter(candidate -> candidate.getVoucherId().equals(voucherId))
            .orElseThrow(() -> notFound("No se encontró la observación del comprobante."));
        String normalizedDecision = decision == null ? "" : decision.trim().toUpperCase();
        if (!Set.of("CORREGIDO", "JUSTIFICADO", "EXCLUIDO").contains(normalizedDecision)) {
            throw badRequest("La decisión debe ser CORREGIDO, JUSTIFICADO o EXCLUIDO.");
        }
        String normalizedReason = requiredText(reason, 1000, "Explique la resolución.");
        VoucherResolution resolution = resolutionRepository.save(new VoucherResolution(
            finding.getId(), voucher.getId(), normalizedDecision, normalizedReason,
            optionalText(evidenceReference, 500), actor.getName()
        ));
        recordAudit(actor.getName(), voucher.getCompanyRuc(), "OBSERVACION", finding.getId().toString(),
            "RESOLUCION_REGISTRADA", "resultado=" + finding.getSeverity(),
            "decision=" + normalizedDecision + ";motivo=" + normalizedReason);
        return resolutionResponse(resolution);
    }

    @Transactional
    public DeclarationResponse createDeclaration(
        String companyRuc,
        String period,
        String declarationType,
        Map<String, Object> payload,
        Authentication actor
    ) {
        requireRole(actor, "ROLE_OPERATOR");
        requireCompany(actor, companyRuc);
        validatePeriod(period);
        String normalizedType = requiredText(declarationType, 40, "Indique el tipo de declaración.")
            .toUpperCase();
        if (!normalizedType.matches("[A-Z0-9_-]+")) {
            throw badRequest("El tipo de declaración contiene caracteres no admitidos.");
        }
        String payloadJson = validatePayload(payload);
        TaxDeclaration declaration = declarationRepository.save(new TaxDeclaration(
            companyRuc, period, normalizedType, actor.getName()
        ));
        DeclarationVersion version = saveVersion(declaration, payloadJson, actor.getName());
        declarationRepository.save(declaration);
        recordAudit(actor.getName(), companyRuc, "DECLARACION", declaration.getId().toString(),
            "DECLARACION_CREADA", null,
            "estado=BORRADOR;periodo=" + period + ";tipo=" + normalizedType
                + ";version=" + version.getVersionNumber());
        return declarationResponse(declaration, true);
    }

    @Transactional(readOnly = true)
    public List<DeclarationResponse> listDeclarations(Authentication actor, String companyRuc) {
        requireInternalRole(actor);
        List<String> scopedCompanies = companyAuthorizationService.findAccessibleCompanyRucs(actor);
        if (companyRuc != null && !companyRuc.isBlank()) {
            requireCompany(actor, companyRuc);
            scopedCompanies = List.of(companyRuc);
        }
        if (scopedCompanies.isEmpty()) {
            return List.of();
        }
        return declarationRepository.findAllByCompanyRucInOrderByCreatedAtDesc(scopedCompanies)
            .stream().map(declaration -> declarationResponse(declaration, false)).toList();
    }

    @Transactional(readOnly = true)
    public DeclarationResponse getDeclaration(Long id, Authentication actor) {
        requireInternalRole(actor);
        TaxDeclaration declaration = accessibleDeclaration(id, actor);
        return declarationResponse(declaration, true);
    }

    @Transactional
    public DeclarationResponse createDeclarationVersion(
        Long id,
        Map<String, Object> payload,
        Authentication actor
    ) {
        requireRole(actor, "ROLE_OPERATOR");
        TaxDeclaration declaration = accessibleDeclaration(id, actor);
        if (!actor.getName().equals(declaration.getPreparedBy())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                "Solo la persona preparadora puede crear una nueva versión.");
        }
        if (!Set.of("BORRADOR", "OBSERVADA").contains(declaration.getStatus())) {
            throw conflict("Solo un borrador o una declaración devuelta puede modificarse.");
        }
        String payloadJson = validatePayload(payload);
        String previousStatus = declaration.getStatus();
        int previousVersion = declaration.getCurrentVersion();
        DeclarationVersion version = saveVersion(declaration, payloadJson, actor.getName());
        declaration.setStatus("BORRADOR");
        declarationRepository.save(declaration);
        recordAudit(actor.getName(), declaration.getCompanyRuc(), "DECLARACION",
            declaration.getId().toString(), "VERSION_DECLARACION_CREADA",
            "version=" + previousVersion + ";estado=" + previousStatus,
            "version=" + version.getVersionNumber() + ";estado=BORRADOR");
        return declarationResponse(declaration, true);
    }

    @Transactional
    public DeclarationResponse submitForApproval(Long id, Authentication actor) {
        requireRole(actor, "ROLE_OPERATOR");
        TaxDeclaration declaration = accessibleDeclaration(id, actor);
        if (!actor.getName().equals(declaration.getPreparedBy())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                "Solo la persona preparadora puede enviar la declaración a revisión.");
        }
        if (!Set.of("BORRADOR", "OBSERVADA").contains(declaration.getStatus())
            || declaration.getCurrentVersion() < 1) {
            throw conflict("La declaración debe tener una versión preparada y estar en borrador.");
        }
        String previousStatus = declaration.getStatus();
        declaration.setStatus("PENDIENTE_APROBACION");
        declarationRepository.save(declaration);
        recordAudit(actor.getName(), declaration.getCompanyRuc(), "DECLARACION",
            declaration.getId().toString(), "DECLARACION_ENVIADA_A_REVISION",
            "estado=" + previousStatus, "estado=PENDIENTE_APROBACION;version="
                + declaration.getCurrentVersion());
        return declarationResponse(declaration, true);
    }

    @Transactional
    public DeclarationResponse decideApproval(
        Long id,
        String decision,
        String comment,
        Authentication actor
    ) {
        requireRole(actor, "ROLE_ADMIN");
        TaxDeclaration declaration = accessibleDeclaration(id, actor);
        if (!"PENDIENTE_APROBACION".equals(declaration.getStatus())) {
            throw conflict("Solo se puede decidir una declaración pendiente de aprobación.");
        }
        if (actor.getName().equals(declaration.getPreparedBy())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                "La persona que preparó la declaración no puede aprobarla.");
        }
        String normalizedDecision = decision == null ? "" : decision.trim().toUpperCase();
        if (!Set.of("APROBAR", "DEVOLVER").contains(normalizedDecision)) {
            throw badRequest("La decisión debe ser APROBAR o DEVOLVER.");
        }
        String normalizedComment = requiredText(comment, 1000, "Incluya un comentario de aprobación.");
        DeclarationVersion version = declarationVersionRepository
            .findByDeclarationIdAndVersionNumber(id, declaration.getCurrentVersion())
            .orElseThrow(() -> conflict("La versión pendiente no está disponible."));
        DeclarationApproval approval = approvalRepository.save(new DeclarationApproval(
            declaration.getId(), version.getId(), normalizedDecision, normalizedComment, actor.getName()
        ));
        String previousStatus = declaration.getStatus();
        declaration.setStatus("APROBAR".equals(normalizedDecision) ? "APROBADA" : "OBSERVADA");
        declarationRepository.save(declaration);
        recordAudit(actor.getName(), declaration.getCompanyRuc(), "DECLARACION",
            declaration.getId().toString(), "APROBACION_" + normalizedDecision,
            "estado=" + previousStatus, "estado=" + declaration.getStatus()
                + ";version=" + version.getVersionNumber());
        return declarationResponse(declaration, true);
    }

    @Transactional
    public DeclarationResponse recordPresentation(
        Long id,
        String officialReference,
        String result,
        LocalDate presentedAt,
        String evidenceReference,
        Authentication actor
    ) {
        requireInternalRole(actor);
        TaxDeclaration declaration = accessibleDeclaration(id, actor);
        if (!"APROBADA".equals(declaration.getStatus())) {
            throw conflict("Solo una versión aprobada internamente puede registrarse como presentada.");
        }
        DeclarationVersion version = declarationVersionRepository
            .findByDeclarationIdAndVersionNumber(id, declaration.getCurrentVersion())
            .orElseThrow(() -> conflict("No se encontró la versión aprobada."));
        DeclarationApproval latestApproval = approvalRepository
            .findAllByDeclarationIdOrderByCreatedAtAsc(id).stream()
            .filter(approval -> approval.getVersionId().equals(version.getId()))
            .reduce((first, second) -> second)
            .orElseThrow(() -> conflict("La versión no tiene aprobación interna."));
        if (!"APROBAR".equals(latestApproval.getDecision())) {
            throw conflict("La versión actual no tiene aprobación vigente.");
        }
        String normalizedResult = result == null ? "" : result.trim().toUpperCase();
        if (!Set.of("PRESENTADA", "RECHAZADA").contains(normalizedResult)) {
            throw badRequest("El resultado debe ser PRESENTADA o RECHAZADA.");
        }
        String official = requiredText(officialReference, 160, "Indique la referencia oficial.");
        String evidence = requiredText(evidenceReference, 500, "Registre la referencia de la constancia.");
        if (presentedAt == null) {
            throw badRequest("Indique la fecha de presentación.");
        }
        DeclarationFiling filing = filingRepository.save(new DeclarationFiling(
            declaration.getId(), version.getId(), official, normalizedResult, presentedAt, evidence,
            actor.getName()
        ));
        declaration.setStatus(normalizedResult);
        declarationRepository.save(declaration);
        recordAudit(actor.getName(), declaration.getCompanyRuc(), "DECLARACION",
            declaration.getId().toString(), "PRESENTACION_MANUAL_REGISTRADA",
            "estado=APROBADA", "estado=" + normalizedResult + ";referencia=" + official);
        return declarationResponse(declaration, true);
    }

    @Transactional(readOnly = true)
    public List<AuditResponse> listAuditEvents(Authentication actor, String companyRuc) {
        return listAuditEvents(actor, companyRuc, null, null, null);
    }

    @Transactional(readOnly = true)
    public List<AuditResponse> listAuditEvents(
        Authentication actor,
        String companyRuc,
        String actorFilter,
        String entityTypeFilter,
        String operationFilter
    ) {
        requireRole(actor, "ROLE_ADMIN");
        List<AuditEvent> events;
        if (companyRuc != null && !companyRuc.isBlank()) {
            requireCompany(actor, companyRuc);
            events = auditRepository.findAllByCompanyRucOrderByOccurredAtDesc(
                companyRuc, PageRequest.of(0, 250)
            );
        } else {
            events = auditRepository.findAllByOrderByOccurredAtDesc(PageRequest.of(0, 250));
        }
        String normalizedActor = actorFilter == null ? "" : actorFilter.trim().toLowerCase();
        String normalizedEntity = entityTypeFilter == null ? "" : entityTypeFilter.trim().toUpperCase();
        String normalizedOperation = operationFilter == null ? "" : operationFilter.trim().toUpperCase();

        return events.stream()
            .filter(event -> normalizedActor.isEmpty()
                || event.getActor().toLowerCase().contains(normalizedActor))
            .filter(event -> normalizedEntity.isEmpty()
                || event.getEntityType().toUpperCase().equals(normalizedEntity))
            .filter(event -> normalizedOperation.isEmpty()
                || event.getOperation().toUpperCase().contains(normalizedOperation))
            .limit(150)
            .map(this::auditResponse)
            .toList();
    }

    @Transactional(readOnly = true)
    public Map<String, Object> dashboardSummary() {
        List<ValidationFinding> findings = findingRepository.findAll();
        List<TaxDeclaration> declarations = declarationRepository.findAll();
        long activeCompanies = empresaRepository.findAll().stream()
            .filter(company -> !"INACTIVA".equalsIgnoreCase(company.getStatus()))
            .count();
        long pendingDeclarations = declarations.stream()
            .filter(declaration -> Set.of("BORRADOR", "PENDIENTE_APROBACION", "OBSERVADA")
                .contains(declaration.getStatus()))
            .count();
        long pendingApprovals = declarations.stream()
            .filter(declaration -> "PENDIENTE_APROBACION".equals(declaration.getStatus()))
            .count();
        long observationsCount = findings.stream()
            .filter(finding -> "OBSERVATION".equals(finding.getSeverity()))
            .count();
        long errorsCount = findings.stream()
            .filter(finding -> "ERROR".equals(finding.getSeverity()))
            .count();
        return Map.of(
            "empresasActivas", activeCompanies,
            "observaciones", observationsCount,
            "errores", errorsCount,
            "hallazgosTotales", findings.size(),
            "resolucionesRegistradas", resolutionRepository.count(),
            "declaracionesPendientes", pendingDeclarations,
            "aprobacionesPendientes", pendingApprovals
        );
    }

    private List<ValidationRuleVersion> activeRules() {
        List<ValidationRuleVersion> rules = ruleRepository.findAllByActiveTrueOrderByRuleCodeAsc();
        if (!rules.isEmpty()) {
            return rules;
        }
        LocalDate effectiveFrom = LocalDate.of(2000, 1, 1);
        List<ValidationRuleVersion> defaults = List.of(
            new ValidationRuleVersion("COUNTERPARTY_RUC_FORMAT", 1,
                "Formato del RUC de contraparte", "Comprueba que el identificador de contraparte contenga once dígitos.",
                "Control mecánico del estudio; no determina validez tributaria.", effectiveFrom, true),
            new ValidationRuleVersion("ISSUE_DATE_IN_PERIOD", 1,
                "Fecha dentro del periodo", "Compara el mes de emisión con el periodo contable seleccionado.",
                "Control mecánico del estudio; no determina aceptación tributaria.", effectiveFrom, true),
            new ValidationRuleVersion("AMOUNTS_CONSISTENT", 1,
                "Coherencia de importes", "Comprueba importes no negativos y subtotal más impuesto igual al total.",
                "Control aritmético; requiere revisión profesional ante una observación.", effectiveFrom, true),
            new ValidationRuleVersion("CURRENCY_SUPPORTED", 1,
                "Moneda identificada", "Comprueba que la moneda declarada sea PEN o USD.",
                "Control mecánico del formato manual habilitado.", effectiveFrom, true),
            new ValidationRuleVersion("DOCUMENT_IDENTITY_COMPLETE", 1,
                "Identidad del comprobante", "Comprueba que la serie no esté vacía y que el número sea mayor que cero.",
                "Control mecánico de completitud; no valida el comprobante ante SUNAT.", effectiveFrom, true),
            new ValidationRuleVersion("ISSUE_DATE_NOT_FUTURE", 1,
                "Fecha de emisión no futura", "Marca los comprobantes con fecha de emisión posterior a hoy.",
                "Control mecánico del estudio; requiere revisión profesional.", effectiveFrom, true),
            new ValidationRuleVersion("TAX_AMOUNT_BOUNDS", 1,
                "Rango del impuesto", "Comprueba que el impuesto no sea negativo, no supere el total y no exceda el 50% de la base.",
                "Control de razonabilidad; no determina la tasa tributaria aplicable.", effectiveFrom, true)
        );
        for (ValidationRuleVersion rule : defaults) {
            if (!ruleRepository.existsByRuleCodeAndVersion(rule.getRuleCode(), rule.getVersion())) {
                ruleRepository.save(rule);
            }
        }
        return ruleRepository.findAllByActiveTrueOrderByRuleCodeAsc();
    }

    private void evaluateVoucher(
        AccountingVoucher voucher,
        ValidationRun run,
        List<ValidationRuleVersion> rules
    ) {
        List<ValidationFinding> findings = new ArrayList<>();
        LocalDate issueDate = voucher.getIssueDate();
        for (ValidationRuleVersion rule : rules) {
            if (issueDate.isBefore(rule.getEffectiveFrom())
                || (rule.getEffectiveUntil() != null && issueDate.isAfter(rule.getEffectiveUntil()))) {
                continue;
            }
            switch (rule.getRuleCode()) {
                case "COUNTERPARTY_RUC_FORMAT" -> {
                    if (!voucher.getCounterpartyRuc().matches("\\d{11}")) {
                        findings.add(finding(run, voucher, rule, "ERROR", "counterpartyRuc",
                            voucher.getCounterpartyRuc(), "11 dígitos",
                            "El RUC de la contraparte debe contener once dígitos."));
                    }
                }
                case "ISSUE_DATE_IN_PERIOD" -> {
                    String issuePeriod = issueDate.toString().substring(0, 7);
                    if (!issuePeriod.equals(voucher.getPeriod())) {
                        findings.add(finding(run, voucher, rule, "OBSERVATION", "issueDate",
                            issueDate.toString(), voucher.getPeriod(),
                            "La fecha de emisión no corresponde al periodo del lote."));
                    }
                }
                case "AMOUNTS_CONSISTENT" -> {
                    BigDecimal sum = voucher.getSubtotal().add(voucher.getTaxAmount());
                    boolean negative = voucher.getSubtotal().signum() < 0
                        || voucher.getTaxAmount().signum() < 0 || voucher.getTotalAmount().signum() < 0;
                    if (negative || sum.compareTo(voucher.getTotalAmount()) != 0) {
                        findings.add(finding(run, voucher, rule, negative ? "ERROR" : "OBSERVATION",
                            "subtotal,tax,total",
                            voucher.getSubtotal().toPlainString() + "+"
                                + voucher.getTaxAmount().toPlainString() + "="
                                + voucher.getTotalAmount().toPlainString(),
                            "subtotal + tax = total; importes no negativos",
                            negative
                                ? "Se encontraron importes negativos que requieren revisión."
                                : "El subtotal más el impuesto no coincide con el total."));
                    }
                }
                case "CURRENCY_SUPPORTED" -> {
                    if (!Set.of("PEN", "USD").contains(voucher.getCurrency())) {
                        findings.add(finding(run, voucher, rule, "ERROR", "currency",
                            voucher.getCurrency(), "PEN o USD",
                            "La moneda no está incluida en el formato de importación habilitado."));
                    }
                }
                case "DOCUMENT_IDENTITY_COMPLETE" -> {
                    boolean incomplete = voucher.getSeries() == null || voucher.getSeries().isBlank()
                        || voucher.getDocumentNumber() == null || voucher.getDocumentNumber().isBlank()
                        || "0".equals(voucher.getDocumentNumber());
                    if (incomplete) {
                        findings.add(finding(run, voucher, rule, "ERROR", "series,documentNumber",
                            (voucher.getSeries() == null ? "" : voucher.getSeries()) + "-"
                                + (voucher.getDocumentNumber() == null ? "" : voucher.getDocumentNumber()),
                            "serie no vacía y número mayor que cero",
                            "El comprobante necesita serie y número para poder identificarse."));
                    }
                }
                case "ISSUE_DATE_NOT_FUTURE" -> {
                    if (issueDate.isAfter(LocalDate.now())) {
                        findings.add(finding(run, voucher, rule, "OBSERVATION", "issueDate",
                            issueDate.toString(), LocalDate.now().toString(),
                            "La fecha de emisión es posterior a hoy; verifica el comprobante."));
                    }
                }
                case "TAX_AMOUNT_BOUNDS" -> {
                    BigDecimal tax = voucher.getTaxAmount();
                    BigDecimal total = voucher.getTotalAmount();
                    BigDecimal base = voucher.getSubtotal();
                    boolean outOfRange = tax.signum() < 0 || tax.compareTo(total) > 0
                        || (base.signum() > 0 && tax.compareTo(base.multiply(new BigDecimal("0.50"))) > 0);
                    if (outOfRange) {
                        findings.add(finding(run, voucher, rule, "OBSERVATION", "taxAmount",
                            tax.toPlainString(), "0 <= tax <= total; tax <= 50% de la base",
                            "El impuesto está fuera del rango razonable; revisa la tasa aplicada."));
                    }
                }
                default -> {
                    // Unknown rules are retained as versioned data but are not executed implicitly.
                }
            }
        }
        if (!findings.isEmpty()) {
            findingRepository.saveAll(findings);
        }
        String status = findings.stream().anyMatch(finding -> "ERROR".equals(finding.getSeverity()))
            ? "CON_ERROR" : findings.isEmpty() ? "SIN_ALERTAS" : "OBSERVADO";
        voucher.setValidationStatus(status);
        voucherRepository.save(voucher);
    }

    private ValidationFinding finding(
        ValidationRun run,
        AccountingVoucher voucher,
        ValidationRuleVersion rule,
        String severity,
        String field,
        String actual,
        String reference,
        String message
    ) {
        return new ValidationFinding(run.getId(), voucher.getId(), rule.getRuleCode(),
            rule.getVersion(), severity, field, actual, reference, message);
    }

    private List<VoucherResponse> voucherResponses(Collection<AccountingVoucher> vouchers) {
        if (vouchers.isEmpty()) {
            return List.of();
        }
        List<Long> voucherIds = vouchers.stream().map(AccountingVoucher::getId).toList();
        Map<Long, ImportBatch> batches = importBatchRepository.findAllById(
            vouchers.stream().map(AccountingVoucher::getImportBatchId).distinct().toList()
        ).stream().collect(Collectors.toMap(ImportBatch::getId, Function.identity()));
        List<ValidationFinding> findings = findingRepository.findAllByVoucherIdInOrderByCreatedAtAsc(voucherIds);
        Map<Long, List<ValidationFinding>> findingsByVoucher = findings.stream()
            .collect(Collectors.groupingBy(ValidationFinding::getVoucherId));
        List<Long> findingIds = findings.stream().map(ValidationFinding::getId).toList();
        Map<Long, List<VoucherResolution>> resolutionsByFinding = findingIds.isEmpty()
            ? Map.of()
            : resolutionRepository.findAllByFindingIdInOrderByCreatedAtAsc(findingIds)
                .stream().collect(Collectors.groupingBy(VoucherResolution::getFindingId));
        return vouchers.stream().map(voucher -> {
            ImportBatch batch = batches.get(voucher.getImportBatchId());
            List<FindingResponse> voucherFindings = findingsByVoucher
                .getOrDefault(voucher.getId(), List.of()).stream()
                .map(finding -> findingResponse(finding,
                    resolutionsByFinding.getOrDefault(finding.getId(), List.of())))
                .toList();
            return voucherResponse(voucher, batch, voucherFindings);
        }).toList();
    }

    private VoucherResponse voucherResponse(
        AccountingVoucher voucher,
        ImportBatch batch,
        List<FindingResponse> findings
    ) {
        SourceInfo source = new SourceInfo(
            batch == null ? "MANUAL_CSV" : batch.getOrigin(),
            batch == null ? "" : batch.getSourceFilename(),
            batch == null ? "" : batch.getSourceSha256(),
            voucher.getOriginId(),
            voucher.getSourceLineNumber(),
            voucher.getSourcePayload(),
            voucher.getNormalizationVersion(),
            voucher.getCreatedBy(),
            voucher.getCreatedAt()
        );
        return new VoucherResponse(
            voucher.getId(), voucher.getCompanyRuc(), voucher.getPeriod(), voucher.getVoucherType(),
            voucher.getCounterpartyRuc(), voucher.getDocumentType(), voucher.getSeries(),
            voucher.getDocumentNumber(), voucher.getIssueDate(), voucher.getCurrency(),
            voucher.getSubtotal(), voucher.getTaxAmount(), voucher.getTotalAmount(),
            voucher.getValidationStatus(),
            "Resultado mecánico informativo; no equivale a aceptación tributaria ni a deducibilidad.",
            source, findings, voucher.getCreatedAt()
        );
    }

    private FindingResponse findingResponse(
        ValidationFinding finding,
        List<VoucherResolution> resolutions
    ) {
        return new FindingResponse(
            finding.getId(), finding.getRuleCode(), finding.getRuleVersion(), finding.getSeverity(),
            finding.getFieldName(), finding.getActualValue(), finding.getReferenceValue(),
            finding.getMessage(), resolutions.stream().map(this::resolutionResponse).toList(),
            finding.getCreatedAt()
        );
    }

    private ResolutionResponse resolutionResponse(VoucherResolution resolution) {
        return new ResolutionResponse(
            resolution.getId(), resolution.getFindingId(), resolution.getDecision(),
            resolution.getReason(), resolution.getEvidenceReference(), resolution.getResolvedBy(),
            resolution.getCreatedAt()
        );
    }

    private VoucherInput parseVoucherRow(List<String> row, Map<String, Integer> headerPositions, int sourceLine) {
        if (row.size() != CSV_HEADERS.size()) {
            throw new IllegalArgumentException("La fila no contiene las doce columnas esperadas.");
        }
        String type = value(row, headerPositions, "operation_type").toUpperCase();
        if (!Set.of("COMPRA", "VENTA").contains(type)) {
            throw new IllegalArgumentException("operation_type debe ser COMPRA o VENTA.");
        }
        String period = value(row, headerPositions, "period");
        if (!PERIOD_PATTERN.matcher(period).matches()) {
            throw new IllegalArgumentException("period debe tener formato AAAA-MM.");
        }
        String counterpartyRuc = value(row, headerPositions, "counterparty_ruc");
        if (counterpartyRuc.isBlank() || counterpartyRuc.length() > 20) {
            throw new IllegalArgumentException("counterparty_ruc es obligatorio y no puede superar 20 caracteres.");
        }
        String documentType = requiredText(value(row, headerPositions, "document_type"), 30,
            "document_type es obligatorio.");
        String series = requiredText(value(row, headerPositions, "series"), 40, "series es obligatorio.");
        String documentNumber = requiredText(value(row, headerPositions, "document_number"), 60,
            "document_number es obligatorio.");
        LocalDate issueDate;
        try {
            issueDate = LocalDate.parse(value(row, headerPositions, "issue_date"));
        } catch (DateTimeParseException exception) {
            throw new IllegalArgumentException("issue_date debe tener formato AAAA-MM-DD.");
        }
        String currency = requiredText(value(row, headerPositions, "currency"), 3, "currency es obligatoria.")
            .toUpperCase();
        BigDecimal subtotal = decimal(value(row, headerPositions, "subtotal"), "subtotal");
        BigDecimal tax = decimal(value(row, headerPositions, "tax"), "tax");
        BigDecimal total = decimal(value(row, headerPositions, "total"), "total");
        String originId = optionalText(value(row, headerPositions, "origin_id"), 160);
        return new VoucherInput(type, period, counterpartyRuc, documentType.toUpperCase(),
            series, documentNumber, issueDate, currency, subtotal, tax, total, originId, sourceLine);
    }

    private Map<String, Integer> parseHeaders(String headerLine) {
        List<String> headers = parseCsvLine(headerLine).stream()
            .map(value -> value.trim().toLowerCase()).toList();
        if (headers.size() != CSV_HEADERS.size()
            || !headers.containsAll(CSV_HEADERS)
            || headers.stream().distinct().count() != headers.size()) {
            throw badRequest("Encabezados CSV requeridos: " + String.join(",", CSV_HEADERS) + ".");
        }
        Map<String, Integer> positions = new HashMap<>();
        for (int index = 0; index < headers.size(); index++) {
            positions.put(headers.get(index), index);
        }
        return positions;
    }

    private List<String> parseCsvLine(String line) {
        List<String> values = new ArrayList<>();
        StringBuilder cell = new StringBuilder();
        boolean quoted = false;
        for (int index = 0; index < line.length(); index++) {
            char current = line.charAt(index);
            if (current == '"') {
                if (quoted && index + 1 < line.length() && line.charAt(index + 1) == '"') {
                    cell.append('"');
                    index++;
                } else {
                    quoted = !quoted;
                }
            } else if (current == ',' && !quoted) {
                values.add(cell.toString().trim());
                cell.setLength(0);
            } else {
                cell.append(current);
            }
        }
        if (quoted) {
            throw badRequest("La fila CSV contiene comillas sin cerrar o campos multilínea no admitidos.");
        }
        values.add(cell.toString().trim());
        return values;
    }

    private String value(List<String> row, Map<String, Integer> positions, String key) {
        Integer position = positions.get(key);
        if (position == null || position >= row.size()) {
            throw new IllegalArgumentException("Falta la columna " + key + ".");
        }
        return row.get(position).trim();
    }

    private BigDecimal decimal(String raw, String field) {
        try {
            BigDecimal value = new BigDecimal(raw.trim());
            return value.setScale(2, RoundingMode.UNNECESSARY);
        } catch (NumberFormatException | ArithmeticException exception) {
            throw new IllegalArgumentException(field + " debe ser un decimal exacto con máximo dos decimales.");
        }
    }

    private String businessIdentity(String companyRuc, VoucherInput input) {
        return String.join("|", companyRuc, input.voucherType(), input.counterpartyRuc().toUpperCase(),
            input.documentType().toUpperCase(), input.series().toUpperCase(),
            input.documentNumber().toUpperCase());
    }

    private String sourcePayload(String row) {
        if (row.length() > 8000) {
            throw new IllegalArgumentException("La fila supera el límite de 8000 caracteres.");
        }
        return row;
    }

    private DeclarationVersion saveVersion(
        TaxDeclaration declaration,
        String payloadJson,
        String actor
    ) {
        int versionNumber = declaration.nextVersion();
        DeclarationVersion version = declarationVersionRepository.save(new DeclarationVersion(
            declaration.getId(), versionNumber, payloadJson, sha256(payloadJson.getBytes(StandardCharsets.UTF_8)),
            actor
        ));
        return version;
    }

    private String validatePayload(Map<String, Object> payload) {
        if (payload == null || payload.isEmpty()) {
            throw badRequest("El contenido de la declaración debe ser un objeto JSON no vacío.");
        }
        String serialized;
        try {
            serialized = objectMapper.writeValueAsString(payload);
        } catch (JsonProcessingException exception) {
            throw badRequest("El contenido de la declaración no es JSON válido.");
        }
        if (serialized.getBytes(StandardCharsets.UTF_8).length > MAX_DECLARATION_BYTES) {
            throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE,
                "El contenido de la declaración supera 100 KB.");
        }
        return serialized;
    }

    private DeclarationResponse declarationResponse(TaxDeclaration declaration, boolean includeHistory) {
        List<DeclarationVersionResponse> versions = includeHistory
            ? declarationVersionRepository.findAllByDeclarationIdOrderByVersionNumberDesc(declaration.getId())
                .stream().map(this::declarationVersionResponse).toList()
            : List.of();
        List<ApprovalResponse> approvals = includeHistory
            ? approvalRepository.findAllByDeclarationIdOrderByCreatedAtAsc(declaration.getId())
                .stream().map(this::approvalResponse).toList()
            : List.of();
        List<FilingResponse> presentations = includeHistory
            ? filingRepository.findAllByDeclarationIdOrderByCreatedAtAsc(declaration.getId())
                .stream().map(this::filingResponse).toList()
            : List.of();
        return new DeclarationResponse(
            declaration.getId(), declaration.getCompanyRuc(), declaration.getPeriod(),
            declaration.getDeclarationType(), declaration.getStatus(), declaration.getPreparedBy(),
            declaration.getCurrentVersion(), versions, approvals, presentations,
            declaration.getCreatedAt(), declaration.getUpdatedAt()
        );
    }

    private DeclarationVersionResponse declarationVersionResponse(DeclarationVersion version) {
        try {
            Map<String, Object> payload = objectMapper.readValue(
                version.getPayloadJson(), new TypeReference<>() { }
            );
            return new DeclarationVersionResponse(
                version.getId(), version.getVersionNumber(), payload,
                version.getContentSha256(), version.getCreatedBy(), version.getCreatedAt()
            );
        } catch (JsonProcessingException exception) {
            throw new IllegalStateException("El JSON persistido de la declaración no se puede leer.", exception);
        }
    }

    private ApprovalResponse approvalResponse(DeclarationApproval approval) {
        return new ApprovalResponse(approval.getId(), approval.getVersionId(), approval.getDecision(),
            approval.getComment(), approval.getApprovedBy(), approval.getCreatedAt());
    }

    private FilingResponse filingResponse(DeclarationFiling filing) {
        return new FilingResponse(filing.getId(), filing.getVersionId(), filing.getOfficialReference(),
            filing.getResult(), filing.getPresentedAt(), filing.getEvidenceReference(),
            filing.getRecordedBy(), false, filing.getCreatedAt());
    }

    private AuditResponse auditResponse(AuditEvent event) {
        return new AuditResponse(event.getId(), event.getActor(), event.getCompanyRuc(),
            event.getEntityType(), event.getEntityId(), event.getOperation(),
            event.getBeforeValues(), event.getAfterValues(), event.getOccurredAt());
    }

    private TaxDeclaration accessibleDeclaration(Long id, Authentication actor) {
        TaxDeclaration declaration = declarationRepository.findById(id)
            .orElseThrow(() -> notFound("No se encontró la declaración."));
        requireCompany(actor, declaration.getCompanyRuc());
        return declaration;
    }

    private void recordAudit(
        String actor,
        String companyRuc,
        String entityType,
        String entityId,
        String operation,
        String beforeValues,
        String afterValues
    ) {
        auditRepository.save(new AuditEvent(
            actor, companyRuc, entityType, entityId, operation, beforeValues, afterValues
        ));
    }

    public ImportCsvExport exportImportBatchCsv(Authentication actor, Long batchId) {
        ImportBatch batch = importBatchRepository.findById(batchId)
            .orElseThrow(() -> notFound("No se encontró el lote de importación."));
        requireCompany(actor, batch.getCompanyRuc());
        List<AccountingVoucher> vouchers =
            voucherRepository.findAllByImportBatchIdOrderBySourceLineNumberAsc(batchId);

        StringBuilder csv = new StringBuilder("\uFEFF");
        csv.append("operation_type,period,counterparty_ruc,document_type,series,document_number,issue_date,currency,subtotal,tax,total,origin_id\n");
        for (AccountingVoucher voucher : vouchers) {
            csv.append(voucher.getVoucherType()).append(',')
                .append(voucher.getPeriod()).append(',')
                .append(escapeCsv(voucher.getCounterpartyRuc())).append(',')
                .append(escapeCsv(voucher.getDocumentType())).append(',')
                .append(escapeCsv(voucher.getSeries())).append(',')
                .append(escapeCsv(voucher.getDocumentNumber())).append(',')
                .append(voucher.getIssueDate()).append(',')
                .append(voucher.getCurrency()).append(',')
                .append(voucher.getSubtotal().toPlainString()).append(',')
                .append(voucher.getTaxAmount().toPlainString()).append(',')
                .append(voucher.getTotalAmount().toPlainString()).append(',')
                .append(escapeCsv(voucher.getOriginId())).append('\n');
        }

        recordAudit(
            actor.getName(),
            batch.getCompanyRuc(),
            "IMPORTACION",
            String.valueOf(batchId),
            "LOTE_EXPORTADO",
            null,
            "archivo=" + batch.getSourceFilename() + ";filas=" + vouchers.size()
        );
        return new ImportCsvExport("lote-" + batchId + "-reconstruido.csv", csv.toString());
    }

    private static String escapeCsv(String value) {
        if (value == null || value.isEmpty()) {
            return "";
        }
        if (value.contains(",") || value.contains("\"") || value.contains("\n") || value.contains("\r")) {
            return '"' + value.replace("\"", "\"\"") + '"';
        }
        return value;
    }

    private void requireCompany(Authentication actor, String companyRuc) {
        requireInternalRole(actor);
        if (!companyAuthorizationService.canAccess(actor, companyRuc)
            || !empresaRepository.existsById(companyRuc)) {
            throw notFound("No se encontró la empresa.");
        }
    }

    private void requireInternalRole(Authentication actor) {
        if (actor == null || !actor.isAuthenticated()
            || actor.getAuthorities().stream()
                .noneMatch(authority -> INTERNAL_ROLES.contains(authority.getAuthority()))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                "Esta función está disponible solo para usuarios internos autorizados.");
        }
    }

    private void requireRole(Authentication actor, String role) {
        if (actor == null || !actor.isAuthenticated()
            || actor.getAuthorities().stream()
                .noneMatch(authority -> role.equals(authority.getAuthority()))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                "No cuenta con el rol requerido para esta operación.");
        }
    }

    private void validatePeriod(String period) {
        if (period == null || !PERIOD_PATTERN.matcher(period).matches()) {
            throw badRequest("El periodo debe tener formato AAAA-MM.");
        }
    }

    private String requiredText(String value, int maxLength, String message) {
        if (value == null || value.isBlank()) {
            throw badRequest(message);
        }
        String normalized = value.trim();
        if (normalized.length() > maxLength) {
            throw badRequest("El texto supera el máximo de " + maxLength + " caracteres.");
        }
        return normalized;
    }

    private String optionalText(String value, int maxLength) {
        if (value == null || value.isBlank()) {
            return null;
        }
        String normalized = value.trim();
        if (normalized.length() > maxLength) {
            throw badRequest("El texto supera el máximo de " + maxLength + " caracteres.");
        }
        return normalized;
    }

    private String safeFilename(String originalFilename) {
        if (originalFilename == null || originalFilename.isBlank()) {
            throw badRequest("El archivo debe incluir un nombre CSV.");
        }
        String normalized = originalFilename.replace('\\', '/');
        normalized = normalized.substring(normalized.lastIndexOf('/') + 1).trim();
        if (normalized.isBlank() || normalized.length() > 255) {
            throw badRequest("El nombre del archivo no es válido.");
        }
        return normalized;
    }

    private String sha256(byte[] input) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(input));
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException("SHA-256 no está disponible.", exception);
        }
    }

    private ResponseStatusException badRequest(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }

    private ResponseStatusException notFound(String message) {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, message);
    }

    private ResponseStatusException conflict(String message) {
        return new ResponseStatusException(HttpStatus.CONFLICT, message);
    }

    private record VoucherInput(
        String voucherType,
        String period,
        String counterpartyRuc,
        String documentType,
        String series,
        String documentNumber,
        LocalDate issueDate,
        String currency,
        BigDecimal subtotal,
        BigDecimal tax,
        BigDecimal total,
        String originId,
        int sourceLine
    ) {
    }
}
