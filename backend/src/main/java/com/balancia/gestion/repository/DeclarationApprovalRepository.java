package com.balancia.gestion.repository;

import com.balancia.gestion.model.DeclarationApproval;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface DeclarationApprovalRepository extends JpaRepository<DeclarationApproval, Long> {

    List<DeclarationApproval> findAllByDeclarationIdOrderByCreatedAtAsc(Long declarationId);
}
