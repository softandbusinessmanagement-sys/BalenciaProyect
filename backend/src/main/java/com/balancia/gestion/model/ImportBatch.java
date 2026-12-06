package com.balancia.gestion.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.List;

@Entity
@Table(name = "accounting_import_batches")
public class ImportBatch {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "company_ruc", nullable = false, length = 11)
    private String companyRuc;

    @Column(nullable = false, length = 7)
    private String period;

    @Column(name = "source_filename", nullable = false, length = 255)
    private String sourceFilename;

    @Column(name = "source_sha256", nullable = false, length = 64)
    private String sourceSha256;

    @Column(nullable = false, length = 30)
    private String origin;

    @Column(nullable = false, length = 30)
    private String status;

    @Column(name = "processed_count", nullable = false)
    private int processedCount;

    @Column(name = "inserted_count", nullable = false)
    private int insertedCount;

    @Column(name = "skipped_count", nullable = false)
    private int skippedCount;

    @Column(name = "rejected_count", nullable = false)
    private int rejectedCount;

    @Column(name = "error_summary", nullable = false, length = 8000)
    private String errorSummary = "";

    @Column(name = "submitted_by", nullable = false, length = 120)
    private String submittedBy;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected ImportBatch() {
    }

    public ImportBatch(
        String companyRuc,
        String period,
        String sourceFilename,
        String sourceSha256,
        String status,
        String submittedBy
    ) {
        this.companyRuc = companyRuc;
        this.period = period;
        this.sourceFilename = sourceFilename;
        this.sourceSha256 = sourceSha256;
        this.origin = "MANUAL_CSV";
        this.status = status;
        this.submittedBy = submittedBy;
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
    public String getSourceFilename() { return sourceFilename; }
    public String getSourceSha256() { return sourceSha256; }
    public String getOrigin() { return origin; }
    public String getStatus() { return status; }
    public int getProcessedCount() { return processedCount; }
    public int getInsertedCount() { return insertedCount; }
    public int getSkippedCount() { return skippedCount; }
    public int getRejectedCount() { return rejectedCount; }
    public String getErrorSummary() { return errorSummary; }
    public String getSubmittedBy() { return submittedBy; }
    public Instant getCreatedAt() { return createdAt; }

    public void complete(int processed, int inserted, int skipped, int rejected, List<String> errors) {
        this.processedCount = processed;
        this.insertedCount = inserted;
        this.skippedCount = skipped;
        this.rejectedCount = rejected;
        this.status = rejected == 0 ? "COMPLETED" : inserted + skipped == 0 ? "REJECTED" : "PARTIAL";
        String summary = String.join("\n", errors);
        this.errorSummary = summary.length() <= 8000 ? summary : summary.substring(0, 8000);
    }
}
