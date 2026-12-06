package com.balancia.gestion.repository;

import com.balancia.gestion.model.ValidationRuleVersion;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ValidationRuleVersionRepository extends JpaRepository<ValidationRuleVersion, Long> {

    List<ValidationRuleVersion> findAllByActiveTrueOrderByRuleCodeAsc();

    boolean existsByRuleCodeAndVersion(String ruleCode, int version);
}
