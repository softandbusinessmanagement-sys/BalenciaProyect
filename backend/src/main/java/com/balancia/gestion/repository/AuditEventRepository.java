package com.balancia.gestion.repository;

import com.balancia.gestion.model.AuditEvent;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface AuditEventRepository extends JpaRepository<AuditEvent, Long> {

    List<AuditEvent> findAllByOrderByOccurredAtDesc(Pageable pageable);

    List<AuditEvent> findAllByCompanyRucOrderByOccurredAtDesc(String companyRuc, Pageable pageable);
}
