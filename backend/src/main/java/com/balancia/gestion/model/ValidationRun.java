package com.balancia.gestion.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

import java.time.Instant;

@Entity
@Table(name = "validation_runs")
public class ValidationRun {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "company_ruc", nullable = false, length = 11)
    private String companyRuc;

    @Column(nullable = false, length = 7)
    private String period;

    @Column(name = "import_batch_id")
    private Long importBatchId;

    @Column(name = "trigger_type", nullable = false, length = 30)
    private String triggerType;

    @Column(name = "rule_set_version", nullable = false, length = 500)
    private String ruleSetVersion;

    @Column(name = "executed_by", nullable = false, length = 120)
    private String executedBy;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected ValidationRun() {
    }

    public ValidationRun(
        String companyRuc,
        String period,
        Long importBatchId,
        String triggerType,
        String ruleSetVersion,
        String executedBy
    ) {
        this.companyRuc = companyRuc;
        this.period = period;
        this.importBatchId = importBatchId;
        this.triggerType = triggerType;
        this.ruleSetVersion = ruleSetVersion;
        this.executedBy = executedBy;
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
    public Long getImportBatchId() { return importBatchId; }
    public String getTriggerType() { return triggerType; }
    public String getRuleSetVersion() { return ruleSetVersion; }
    public String getExecutedBy() { return executedBy; }
    public Instant getCreatedAt() { return createdAt; }
}
