package com.balancia.gestion.api;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

public final class ClientPortalDtos {

    private ClientPortalDtos() {
    }

    public record ClientCompanySummary(
        String ruc,
        String name,
        String regime,
        String due,
        int rucLastDigit
    ) {
    }

    public record ClientMetrics(
        int totalVouchers,
        int verifiedVouchers,
        int underReviewVouchers,
        BigDecimal salesPenTotal,
        BigDecimal purchasesPenTotal,
        int publishedDeclarations
    ) {
    }

    public record ClientVoucherItem(
        Long id,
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
        String operationalStatus
    ) {
    }

    public record ClientDeclarationItem(
        Long id,
        String period,
        String declarationType,
        String status,
        String officialReference,
        LocalDate presentedAt,
        String evidenceReference,
        Instant updatedAt
    ) {
    }

    public record ClientObligationItem(
        String code,
        String title,
        String period,
        String dueDateLabel,
        String status
    ) {
    }

    public record ClientPortalResponse(
        ClientCompanySummary company,
        ClientMetrics metrics,
        List<ClientVoucherItem> vouchers,
        List<ClientDeclarationItem> declarations,
        List<ClientObligationItem> obligations
    ) {
    }
}
