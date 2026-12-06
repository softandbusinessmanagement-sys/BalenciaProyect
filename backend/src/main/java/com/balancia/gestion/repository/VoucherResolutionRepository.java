package com.balancia.gestion.repository;

import com.balancia.gestion.model.VoucherResolution;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;

public interface VoucherResolutionRepository extends JpaRepository<VoucherResolution, Long> {

    List<VoucherResolution> findAllByFindingIdInOrderByCreatedAtAsc(Collection<Long> findingIds);
}
