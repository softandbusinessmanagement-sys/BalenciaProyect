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
@Table(name = "voucher_resolutions")
public class VoucherResolution {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "finding_id", nullable = false)
    private Long findingId;

    @Column(name = "voucher_id", nullable = false)
    private Long voucherId;

    @Column(nullable = false, length = 20)
    private String decision;

    @Column(nullable = false, length = 1000)
    private String reason;

    @Column(name = "evidence_reference", length = 500)
    private String evidenceReference;

    @Column(name = "resolved_by", nullable = false, length = 120)
    private String resolvedBy;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected VoucherResolution() {
    }

    public VoucherResolution(
        Long findingId,
        Long voucherId,
        String decision,
        String reason,
        String evidenceReference,
        String resolvedBy
    ) {
        this.findingId = findingId;
        this.voucherId = voucherId;
        this.decision = decision;
        this.reason = reason;
        this.evidenceReference = evidenceReference;
        this.resolvedBy = resolvedBy;
    }

    @PrePersist
    void setCreatedAt() {
        if (createdAt == null) {
            createdAt = Instant.now();
        }
    }

    public Long getId() { return id; }
    public Long getFindingId() { return findingId; }
    public Long getVoucherId() { return voucherId; }
    public String getDecision() { return decision; }
    public String getReason() { return reason; }
    public String getEvidenceReference() { return evidenceReference; }
    public String getResolvedBy() { return resolvedBy; }
    public Instant getCreatedAt() { return createdAt; }
}
