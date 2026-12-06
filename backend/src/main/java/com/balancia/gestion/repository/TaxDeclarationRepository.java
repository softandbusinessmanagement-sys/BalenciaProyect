package com.balancia.gestion.repository;

import com.balancia.gestion.model.TaxDeclaration;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;

public interface TaxDeclarationRepository extends JpaRepository<TaxDeclaration, Long> {

    List<TaxDeclaration> findAllByCompanyRucInOrderByCreatedAtDesc(Collection<String> companyRucs);
}
