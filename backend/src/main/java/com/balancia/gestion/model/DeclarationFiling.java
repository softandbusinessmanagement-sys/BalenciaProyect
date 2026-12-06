package com.balancia.gestion.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "declaration_filings")
public class DeclarationFiling {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "declaration_id", nullable = false)
    private Long declarationId;

    @Column(name = "version_id", nullable = false)
    private Long versionId;

    @Column(name = "official_reference", nullable = false, length = 160)
    private String officialReference;

    @Column(name = "filing_result", nullable = false, length = 20)
    private String result;

    @Column(name = "presented_at", nullable = false)
    private LocalDate presentedAt;

    @Column(name = "evidence_reference", nullable = false, length = 500)
    private String evidenceReference;

    @Column(name = "recorded_by", nullable = false, length = 120)
    private String recordedBy;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected DeclarationFiling() {
    }

    public DeclarationFiling(
        Long declarationId,
        Long versionId,
        String officialReference,
        String result,
        LocalDate presentedAt,
        String evidenceReference,
        String recordedBy
    ) {
        this.declarationId = declarationId;
        this.versionId = versionId;
        this.officialReference = officialReference;
        this.result = result;
        this.presentedAt = presentedAt;
        this.evidenceReference = evidenceReference;
        this.recordedBy = recordedBy;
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
    public String getOfficialReference() { return officialReference; }
    public String getResult() { return result; }
    public LocalDate getPresentedAt() { return presentedAt; }
    public String getEvidenceReference() { return evidenceReference; }
    public String getRecordedBy() { return recordedBy; }
    public Instant getCreatedAt() { return createdAt; }
}
