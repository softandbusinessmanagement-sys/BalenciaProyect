package com.balancia.gestion.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;

import java.time.Instant;

@Entity
@Table(name = "tax_declarations")
public class TaxDeclaration {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "company_ruc", nullable = false, length = 11)
    private String companyRuc;

    @Column(nullable = false, length = 7)
    private String period;

    @Column(name = "declaration_type", nullable = false, length = 40)
    private String declarationType;

    @Column(nullable = false, length = 30)
    private String status;

    @Column(name = "prepared_by", nullable = false, length = 120)
    private String preparedBy;

    @Column(name = "current_version", nullable = false)
    private int currentVersion;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected TaxDeclaration() {
    }

    public TaxDeclaration(
        String companyRuc,
        String period,
        String declarationType,
        String preparedBy
    ) {
        this.companyRuc = companyRuc;
        this.period = period;
        this.declarationType = declarationType;
        this.status = "BORRADOR";
        this.preparedBy = preparedBy;
        this.currentVersion = 0;
    }

    @PrePersist
    void setCreatedAt() {
        Instant now = Instant.now();
        if (createdAt == null) {
            createdAt = now;
        }
        updatedAt = now;
    }

    @PreUpdate
    void setUpdatedAt() {
        updatedAt = Instant.now();
    }

    public Long getId() { return id; }
    public String getCompanyRuc() { return companyRuc; }
    public String getPeriod() { return period; }
    public String getDeclarationType() { return declarationType; }
    public String getStatus() { return status; }
    public String getPreparedBy() { return preparedBy; }
    public int getCurrentVersion() { return currentVersion; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }

    public int nextVersion() {
        return ++currentVersion;
    }

    public void setStatus(String status) {
        this.status = status;
    }
}
