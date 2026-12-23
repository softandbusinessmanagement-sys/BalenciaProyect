package com.balancia.gestion.api;

import com.balancia.gestion.api.AccountingWorkflowDtos.ApprovalRequest;
import com.balancia.gestion.api.AccountingWorkflowDtos.AuditResponse;
import com.balancia.gestion.api.AccountingWorkflowDtos.CreateDeclarationRequest;
import com.balancia.gestion.api.AccountingWorkflowDtos.DeclarationResponse;
import com.balancia.gestion.api.AccountingWorkflowDtos.DeclarationVersionRequest;
import com.balancia.gestion.api.AccountingWorkflowDtos.ImportCsvExport;
import com.balancia.gestion.api.AccountingWorkflowDtos.ImportResponse;
import com.balancia.gestion.api.AccountingWorkflowDtos.ImportHistoryResponse;
import com.balancia.gestion.api.AccountingWorkflowDtos.PresentationRequest;
import com.balancia.gestion.api.AccountingWorkflowDtos.ResolutionRequest;
import com.balancia.gestion.api.AccountingWorkflowDtos.ResolutionResponse;
import com.balancia.gestion.api.AccountingWorkflowDtos.VoucherResponse;
import com.balancia.gestion.service.AccountingWorkflowService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.nio.charset.StandardCharsets;
import java.util.List;

@RestController
@RequestMapping("/api")
public class AccountingWorkflowController {

    private final AccountingWorkflowService workflowService;

    public AccountingWorkflowController(AccountingWorkflowService workflowService) {
        this.workflowService = workflowService;
    }

    @PostMapping(
        path = "/empresas/{ruc}/importaciones",
        consumes = MediaType.MULTIPART_FORM_DATA_VALUE
    )
    public ResponseEntity<ImportResponse> importCsv(
        @PathVariable String ruc,
        @RequestPart("archivo") MultipartFile archivo,
        Authentication authentication
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(workflowService.importCsv(ruc, archivo, authentication));
    }

    @GetMapping("/importaciones")
    public List<ImportHistoryResponse> importHistory(
        @RequestParam(required = false) String empresaRuc,
        @RequestParam(required = false) String periodo,
        Authentication authentication
    ) {
        return workflowService.listImportHistory(authentication, empresaRuc, periodo);
    }

    @GetMapping(value = "/importaciones/{id}/csv", produces = "text/csv;charset=UTF-8")
    @PreAuthorize("hasAnyRole('ADMIN', 'OPERATOR')")
    public ResponseEntity<byte[]> importBatchCsv(
        @PathVariable Long id,
        Authentication authentication
    ) {
        ImportCsvExport export = workflowService.exportImportBatchCsv(authentication, id);
        return ResponseEntity.ok()
            .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + export.filename() + "\"")
            .contentType(new MediaType("text", "csv", StandardCharsets.UTF_8))
            .body(export.csv().getBytes(StandardCharsets.UTF_8));
    }

    @GetMapping("/comprobantes")
    public List<VoucherResponse> vouchers(
        @RequestParam(required = false) String empresaRuc,
        @RequestParam(required = false) String periodo,
        Authentication authentication
    ) {
        return workflowService.listVouchers(authentication, empresaRuc, periodo);
    }

    @GetMapping("/comprobantes/{id}")
    public VoucherResponse voucher(@PathVariable Long id, Authentication authentication) {
        return workflowService.getVoucher(id, authentication);
    }

    @PostMapping("/comprobantes/{id}/validaciones")
    public VoucherResponse rerunValidation(@PathVariable Long id, Authentication authentication) {
        return workflowService.rerunValidation(id, authentication);
    }

    @PostMapping("/comprobantes/{id}/resoluciones")
    public ResolutionResponse resolve(
        @PathVariable Long id,
        @Valid @RequestBody ResolutionRequest request,
        Authentication authentication
    ) {
        return workflowService.resolveFinding(id, request.findingId(), request.decision(),
            request.reason(), request.evidenceReference(), authentication);
    }

    @PostMapping("/empresas/{ruc}/declaraciones")
    public ResponseEntity<DeclarationResponse> createDeclaration(
        @PathVariable String ruc,
        @Valid @RequestBody CreateDeclarationRequest request,
        Authentication authentication
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(workflowService.createDeclaration(
                ruc, request.period(), request.declarationType(), request.payload(), authentication
            ));
    }

    @GetMapping("/declaraciones")
    public List<DeclarationResponse> declarations(
        @RequestParam(required = false) String empresaRuc,
        Authentication authentication
    ) {
        return workflowService.listDeclarations(authentication, empresaRuc);
    }

    @GetMapping("/declaraciones/{id}")
    public DeclarationResponse declaration(@PathVariable Long id, Authentication authentication) {
        return workflowService.getDeclaration(id, authentication);
    }

    @PostMapping("/declaraciones/{id}/versiones")
    public DeclarationResponse createVersion(
        @PathVariable Long id,
        @Valid @RequestBody DeclarationVersionRequest request,
        Authentication authentication
    ) {
        return workflowService.createDeclarationVersion(id, request.payload(), authentication);
    }

    @PostMapping("/declaraciones/{id}/revision")
    public DeclarationResponse submitForApproval(@PathVariable Long id, Authentication authentication) {
        return workflowService.submitForApproval(id, authentication);
    }

    @PostMapping("/declaraciones/{id}/aprobacion")
    public DeclarationResponse decideApproval(
        @PathVariable Long id,
        @Valid @RequestBody ApprovalRequest request,
        Authentication authentication
    ) {
        return workflowService.decideApproval(id, request.decision(), request.comment(), authentication);
    }

    @PostMapping("/declaraciones/{id}/presentaciones")
    public ResponseEntity<DeclarationResponse> recordPresentation(
        @PathVariable Long id,
        @Valid @RequestBody PresentationRequest request,
        Authentication authentication
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(workflowService.recordPresentation(
                id, request.officialReference(), request.result(), request.presentedAt(),
                request.evidenceReference(), authentication
            ));
    }

    @GetMapping("/auditoria")
    public List<AuditResponse> audit(
        @RequestParam(required = false) String empresaRuc,
        @RequestParam(required = false) String actor,
        @RequestParam(required = false) String entidad,
        @RequestParam(required = false) String operacion,
        Authentication authentication
    ) {
        return workflowService.listAuditEvents(authentication, empresaRuc, actor, entidad, operacion);
    }
}
