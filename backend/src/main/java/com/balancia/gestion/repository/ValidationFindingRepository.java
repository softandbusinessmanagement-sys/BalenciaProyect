package com.balancia.gestion.repository;

import com.balancia.gestion.model.ValidationFinding;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;

public interface ValidationFindingRepository extends JpaRepository<ValidationFinding, Long> {

    List<ValidationFinding> findAllByVoucherIdOrderByCreatedAtAsc(Long voucherId);

    List<ValidationFinding> findAllByVoucherIdInOrderByCreatedAtAsc(Collection<Long> voucherIds);
}
