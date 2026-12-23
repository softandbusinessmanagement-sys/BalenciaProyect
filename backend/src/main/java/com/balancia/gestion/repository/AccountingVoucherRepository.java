package com.balancia.gestion.repository;

import com.balancia.gestion.model.AccountingVoucher;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;

public interface AccountingVoucherRepository extends JpaRepository<AccountingVoucher, Long> {

    List<AccountingVoucher> findAllByCompanyRucInOrderByCreatedAtDesc(Collection<String> companyRucs);

    List<AccountingVoucher> findAllByImportBatchIdOrderBySourceLineNumberAsc(Long importBatchId);

    boolean existsByBusinessIdentity(String businessIdentity);

    boolean existsByCompanyRucAndOriginId(String companyRuc, String originId);
}
