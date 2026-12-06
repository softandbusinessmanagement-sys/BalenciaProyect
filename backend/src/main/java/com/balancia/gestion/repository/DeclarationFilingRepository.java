package com.balancia.gestion.repository;

import com.balancia.gestion.model.DeclarationFiling;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface DeclarationFilingRepository extends JpaRepository<DeclarationFiling, Long> {

    List<DeclarationFiling> findAllByDeclarationIdOrderByCreatedAtAsc(Long declarationId);

    Optional<DeclarationFiling> findFirstByDeclarationIdOrderByCreatedAtDesc(Long declarationId);
}
