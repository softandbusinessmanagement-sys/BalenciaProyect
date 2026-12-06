package com.balancia.gestion.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

import java.time.Instant;

@Entity
@Table(name = "declaration_versions", uniqueConstraints = {
    @UniqueConstraint(
        name = "uk_declaration_version_number",
        columnNames = {"declaration_id", "version_number"}
    )
})
public class DeclarationVersion {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "declaration_id", nullable = false)
    private Long declarationId;

    @Column(name = "version_number", nullable = false)
    private int versionNumber;

    @Column(name = "payload_json", nullable = false, length = 100000)
    private String payloadJson;

    @Column(name = "content_sha256", nullable = false, length = 64)
    private String contentSha256;

    @Column(name = "created_by", nullable = false, length = 120)
    private String createdBy;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected DeclarationVersion() {
    }

    public DeclarationVersion(
        Long declarationId,
        int versionNumber,
        String payloadJson,
        String contentSha256,
        String createdBy
    ) {
        this.declarationId = declarationId;
        this.versionNumber = versionNumber;
        this.payloadJson = payloadJson;
        this.contentSha256 = contentSha256;
        this.createdBy = createdBy;
    }

    @PrePersist
    void setCreatedAt() {
        if (createdAt == null) {
            createdAt = Instant.now();
        }
    }

    public Long getId() { return id; }
    public Long getDeclarationId() { return declarationId; }
    public int getVersionNumber() { return versionNumber; }
    public String getPayloadJson() { return payloadJson; }
    public String getContentSha256() { return contentSha256; }
    public String getCreatedBy() { return createdBy; }
    public Instant getCreatedAt() { return createdAt; }
}
