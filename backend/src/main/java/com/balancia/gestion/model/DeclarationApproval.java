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
@Table(name = "declaration_approvals")
public class DeclarationApproval {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "declaration_id", nullable = false)
    private Long declarationId;

    @Column(name = "version_id", nullable = false)
    private Long versionId;

    @Column(nullable = false, length = 20)
    private String decision;

    @Column(nullable = false, length = 1000)
    private String comment;

    @Column(name = "approved_by", nullable = false, length = 120)
    private String approvedBy;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected DeclarationApproval() {
    }

    public DeclarationApproval(
        Long declarationId,
        Long versionId,
        String decision,
        String comment,
        String approvedBy
    ) {
        this.declarationId = declarationId;
        this.versionId = versionId;
        this.decision = decision;
        this.comment = comment;
        this.approvedBy = approvedBy;
    }

    @PrePersist
    void setCreatedAt() {
        if (createdAt == null) {
            createdAt = Instant.now();
        }
    }

    public Long getId() { return id; }
    public Long getDeclarationId() { return declarationId; }
    public Long getVersionId() { return versionId; }
    public String getDecision() { return decision; }
    public String getComment() { return comment; }
    public String getApprovedBy() { return approvedBy; }
    public Instant getCreatedAt() { return createdAt; }
}
