package com.balancia.gestion.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "accounting_vouchers")
public class AccountingVoucher {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "company_ruc", nullable = false, length = 11)
    private String companyRuc;

    @Column(nullable = false, length = 7)
    private String period;

    @Column(name = "voucher_type", nullable = false, length = 12)
    private String voucherType;

    @Column(name = "counterparty_ruc", nullable = false, length = 20)
    private String counterpartyRuc;

    @Column(name = "document_type", nullable = false, length = 30)
    private String documentType;

    @Column(nullable = false, length = 40)
    private String series;

    @Column(name = "document_number", nullable = false, length = 60)
    private String documentNumber;

    @Column(name = "issue_date", nullable = false)
    private LocalDate issueDate;

    @Column(nullable = false, length = 3)
    private String currency;

    @Column(nullable = false, precision = 18, scale = 2)
    private BigDecimal subtotal;

    @Column(name = "tax_amount", nullable = false, precision = 18, scale = 2)
    private BigDecimal taxAmount;

    @Column(name = "total_amount", nullable = false, precision = 18, scale = 2)
    private BigDecimal totalAmount;

    @Column(name = "origin_id", length = 160)
    private String originId;

    @Column(name = "business_identity", nullable = false, unique = true, length = 400)
    private String businessIdentity;

    @Column(name = "import_batch_id", nullable = false)
    private Long importBatchId;

    @Column(name = "source_line_number", nullable = false)
    private int sourceLineNumber;

    @Column(name = "source_payload", nullable = false, length = 8000)
    private String sourcePayload;

    @Column(name = "normalization_version", nullable = false, length = 20)
    private String normalizationVersion;

    @Column(name = "validation_status", nullable = false, length = 20)
    private String validationStatus;

    @Column(name = "created_by", nullable = false, length = 120)
    private String createdBy;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected AccountingVoucher() {
    }

    public AccountingVoucher(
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
        BigDecimal taxAmount,
        BigDecimal totalAmount,
        String originId,
        String businessIdentity,
        Long importBatchId,
        int sourceLineNumber,
        String sourcePayload,
        String createdBy
    ) {
        this.companyRuc = companyRuc;
        this.period = period;
        this.voucherType = voucherType;
        this.counterpartyRuc = counterpartyRuc;
        this.documentType = documentType;
        this.series = series;
        this.documentNumber = documentNumber;
        this.issueDate = issueDate;
        this.currency = currency;
        this.subtotal = subtotal;
        this.taxAmount = taxAmount;
        this.totalAmount = totalAmount;
        this.originId = originId;
        this.businessIdentity = businessIdentity;
        this.importBatchId = importBatchId;
        this.sourceLineNumber = sourceLineNumber;
        this.sourcePayload = sourcePayload;
        this.normalizationVersion = "1";
        this.validationStatus = "PENDIENTE";
        this.createdBy = createdBy;
    }

    @PrePersist
    void setCreatedAt() {
        if (createdAt == null) {
            createdAt = Instant.now();
        }
    }

    public Long getId() { return id; }
    public String getCompanyRuc() { return companyRuc; }
    public String getPeriod() { return period; }
    public String getVoucherType() { return voucherType; }
    public String getCounterpartyRuc() { return counterpartyRuc; }
    public String getDocumentType() { return documentType; }
    public String getSeries() { return series; }
    public String getDocumentNumber() { return documentNumber; }
    public LocalDate getIssueDate() { return issueDate; }
    public String getCurrency() { return currency; }
    public BigDecimal getSubtotal() { return subtotal; }
    public BigDecimal getTaxAmount() { return taxAmount; }
    public BigDecimal getTotalAmount() { return totalAmount; }
    public String getOriginId() { return originId; }
    public Long getImportBatchId() { return importBatchId; }
    public int getSourceLineNumber() { return sourceLineNumber; }
    public String getSourcePayload() { return sourcePayload; }
    public String getNormalizationVersion() { return normalizationVersion; }
    public String getValidationStatus() { return validationStatus; }
    public String getCreatedBy() { return createdBy; }
    public Instant getCreatedAt() { return createdAt; }

    public void setValidationStatus(String validationStatus) {
        this.validationStatus = validationStatus;
    }
}
