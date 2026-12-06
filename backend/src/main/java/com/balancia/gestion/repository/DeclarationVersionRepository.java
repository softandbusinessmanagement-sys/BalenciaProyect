package com.balancia.gestion.repository;

import com.balancia.gestion.model.DeclarationVersion;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface DeclarationVersionRepository extends JpaRepository<DeclarationVersion, Long> {

    List<DeclarationVersion> findAllByDeclarationIdOrderByVersionNumberDesc(Long declarationId);

    java.util.Optional<DeclarationVersion> findByDeclarationIdAndVersionNumber(Long declarationId, int versionNumber);
}
