package com.balancia.gestion.repository;

import com.balancia.gestion.model.ImportBatch;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;

public interface ImportBatchRepository extends JpaRepository<ImportBatch, Long> {

    List<ImportBatch> findAllByCompanyRucInOrderByCreatedAtDesc(Collection<String> companyRucs);
}
