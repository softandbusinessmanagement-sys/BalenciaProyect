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
@Table(name = "audit_events")
public class AuditEvent {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 120)
    private String actor;

    @Column(name = "company_ruc", length = 11)
    private String companyRuc;

    @Column(name = "entity_type", nullable = false, length = 50)
    private String entityType;

    @Column(name = "entity_id", nullable = false, length = 80)
    private String entityId;

    @Column(nullable = false, length = 60)
    private String operation;

    @Column(name = "before_values", length = 4000)
    private String beforeValues;

    @Column(name = "after_values", length = 4000)
    private String afterValues;

    @Column(name = "occurred_at", nullable = false)
    private Instant occurredAt;

    protected AuditEvent() {
    }

    public AuditEvent(
        String actor,
        String companyRuc,
        String entityType,
        String entityId,
        String operation,
        String beforeValues,
        String afterValues
    ) {
        this.actor = actor;
        this.companyRuc = companyRuc;
        this.entityType = entityType;
        this.entityId = entityId;
        this.operation = operation;
        this.beforeValues = beforeValues;
        this.afterValues = afterValues;
    }

    @PrePersist
    void setOccurredAt() {
        if (occurredAt == null) {
            occurredAt = Instant.now();
        }
    }

    public Long getId() { return id; }
    public String getActor() { return actor; }
    public String getCompanyRuc() { return companyRuc; }
    public String getEntityType() { return entityType; }
    public String getEntityId() { return entityId; }
    public String getOperation() { return operation; }
    public String getBeforeValues() { return beforeValues; }
    public String getAfterValues() { return afterValues; }
    public Instant getOccurredAt() { return occurredAt; }
}
