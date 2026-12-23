package com.balancia.gestion.api;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

public final class AccountingWorkflowDtos {

    private AccountingWorkflowDtos() {
    }

    public record ImportCsvExport(String filename, String csv) {
    }

    public record ImportResponse(
        Long id,
        String companyRuc,
        String period,
        String status,
        int processed,
        int inserted,
        int skipped,
        int rejected,
        List<String> errors,
        List<VoucherResponse> vouchers
    ) {
    }

    public record ImportHistoryResponse(
        Long id,
        String companyRuc,
        String period,
        String status,
        String origin,
        String filename,
        String sourceSha256,
        int processed,
        int inserted,
        int skipped,
        int rejected,
        List<String> errors,
        String submittedBy,
        Instant createdAt
    ) {
    }

    public record VoucherResponse(
        Long id,
        String companyRuc,
        String period,
        String voucherType,
        String counterpartyRuc,
        String documentType,
        String series,
        String documentNumber,
        LocalDate issueDate,
        String currency,
        BigDecimal subtotal,
        BigDecimal tax,
        BigDecimal total,
        String validationStatus,
        String validationMeaning,
        SourceInfo source,
        List<FindingResponse> findings,
        Instant createdAt
    ) {
    }

    public record SourceInfo(
        String origin,
        String filename,
        String sourceSha256,
        String originId,
        int lineNumber,
        String originalPayload,
        String normalizationVersion,
        String importedBy,
        Instant importedAt
    ) {
    }

    public record FindingResponse(
        Long id,
        String ruleCode,
        int ruleVersion,
        String severity,
        String field,
        String actualValue,
        String referenceValue,
        String message,
        List<ResolutionResponse> resolutions,
        Instant createdAt
    ) {
    }

    public record ResolutionResponse(
        Long id,
        Long findingId,
        String decision,
        String reason,
        String evidenceReference,
        String resolvedBy,
        Instant createdAt
    ) {
    }

    public record CreateDeclarationRequest(
        @NotBlank @Pattern(regexp = "\\d{4}-(0[1-9]|1[0-2])") String period,
        @NotBlank @Size(max = 40) @Pattern(regexp = "[A-Za-z0-9_-]+") String declarationType,
        @NotNull Map<String, Object> payload
    ) {
    }

    public record DeclarationVersionRequest(@NotNull Map<String, Object> payload) {
    }

    public record ApprovalRequest(
        @NotBlank @Pattern(regexp = "APROBAR|DEVOLVER") String decision,
        @NotBlank @Size(max = 1000) String comment
    ) {
    }

    public record PresentationRequest(
        @NotBlank @Size(max = 160) String officialReference,
        @NotBlank @Pattern(regexp = "PRESENTADA|RECHAZADA") String result,
        @NotNull LocalDate presentedAt,
        @NotBlank @Size(max = 500) String evidenceReference
    ) {
    }

    public record ResolutionRequest(
        @NotNull Long findingId,
        @NotBlank @Pattern(regexp = "CORREGIDO|JUSTIFICADO|EXCLUIDO") String decision,
        @NotBlank @Size(max = 1000) String reason,
        @Size(max = 500) String evidenceReference
    ) {
    }

    public record DeclarationVersionResponse(
        Long id,
        int version,
        Map<String, Object> payload,
        String sha256,
        String createdBy,
        Instant createdAt
    ) {
    }

    public record ApprovalResponse(
        Long id,
        Long versionId,
        String decision,
        String comment,
        String approvedBy,
        Instant createdAt
    ) {
    }

    public record FilingResponse(
        Long id,
        Long versionId,
        String officialReference,
        String result,
        LocalDate presentedAt,
        String evidenceReference,
        String recordedBy,
        boolean automaticSubmission,
        Instant createdAt
    ) {
    }

    public record DeclarationResponse(
        Long id,
        String companyRuc,
        String period,
        String declarationType,
        String status,
        String preparedBy,
        int currentVersion,
        List<DeclarationVersionResponse> versions,
        List<ApprovalResponse> approvals,
        List<FilingResponse> presentations,
        Instant createdAt,
        Instant updatedAt
    ) {
    }

    public record AuditResponse(
        Long id,
        String actor,
        String companyRuc,
        String entityType,
        String entityId,
        String operation,
        String beforeValues,
        String afterValues,
        Instant occurredAt
    ) {
    }
}
