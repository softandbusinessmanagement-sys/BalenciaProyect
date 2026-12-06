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
@Table(name = "validation_findings")
public class ValidationFinding {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "validation_run_id", nullable = false)
    private Long validationRunId;

    @Column(name = "voucher_id", nullable = false)
    private Long voucherId;

    @Column(name = "rule_code", nullable = false, length = 50)
    private String ruleCode;

    @Column(name = "rule_version", nullable = false)
    private int ruleVersion;

    @Column(nullable = false, length = 15)
    private String severity;

    @Column(name = "field_name", nullable = false, length = 80)
    private String fieldName;

    @Column(name = "actual_value", nullable = false, length = 300)
    private String actualValue;

    @Column(name = "reference_value", nullable = false, length = 300)
    private String referenceValue;

    @Column(nullable = false, length = 800)
    private String message;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected ValidationFinding() {
    }

    public ValidationFinding(
        Long validationRunId,
        Long voucherId,
        String ruleCode,
        int ruleVersion,
        String severity,
        String fieldName,
        String actualValue,
        String referenceValue,
        String message
    ) {
        this.validationRunId = validationRunId;
        this.voucherId = voucherId;
        this.ruleCode = ruleCode;
        this.ruleVersion = ruleVersion;
        this.severity = severity;
        this.fieldName = fieldName;
        this.actualValue = actualValue;
        this.referenceValue = referenceValue;
        this.message = message;
    }

    @PrePersist
    void setCreatedAt() {
        if (createdAt == null) {
            createdAt = Instant.now();
        }
    }

    public Long getId() { return id; }
    public Long getValidationRunId() { return validationRunId; }
    public Long getVoucherId() { return voucherId; }
    public String getRuleCode() { return ruleCode; }
    public int getRuleVersion() { return ruleVersion; }
    public String getSeverity() { return severity; }
    public String getFieldName() { return fieldName; }
    public String getActualValue() { return actualValue; }
    public String getReferenceValue() { return referenceValue; }
    public String getMessage() { return message; }
    public Instant getCreatedAt() { return createdAt; }
}
