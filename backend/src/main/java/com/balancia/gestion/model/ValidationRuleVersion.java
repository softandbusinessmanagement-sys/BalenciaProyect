package com.balancia.gestion.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

import java.time.LocalDate;

@Entity
@Table(name = "validation_rule_versions", uniqueConstraints = {
    @UniqueConstraint(name = "uk_validation_rule_version", columnNames = {"rule_code", "version"})
})
public class ValidationRuleVersion {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "rule_code", nullable = false, length = 50)
    private String ruleCode;

    @Column(nullable = false)
    private int version;

    @Column(nullable = false, length = 160)
    private String title;

    @Column(nullable = false, length = 800)
    private String description;

    @Column(nullable = false, length = 500)
    private String source;

    @Column(name = "effective_from", nullable = false)
    private LocalDate effectiveFrom;

    @Column(name = "effective_until")
    private LocalDate effectiveUntil;

    @Column(nullable = false)
    private boolean active;

    protected ValidationRuleVersion() {
    }

    public ValidationRuleVersion(
        String ruleCode,
        int version,
        String title,
        String description,
        String source,
        LocalDate effectiveFrom,
        boolean active
    ) {
        this.ruleCode = ruleCode;
        this.version = version;
        this.title = title;
        this.description = description;
        this.source = source;
        this.effectiveFrom = effectiveFrom;
        this.active = active;
    }

    public Long getId() { return id; }
    public String getRuleCode() { return ruleCode; }
    public int getVersion() { return version; }
    public String getTitle() { return title; }
    public String getDescription() { return description; }
    public String getSource() { return source; }
    public LocalDate getEffectiveFrom() { return effectiveFrom; }
    public LocalDate getEffectiveUntil() { return effectiveUntil; }
    public boolean isActive() { return active; }
}
