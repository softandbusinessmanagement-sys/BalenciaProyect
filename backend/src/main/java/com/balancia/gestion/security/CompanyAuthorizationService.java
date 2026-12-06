package com.balancia.gestion.security;

import com.balancia.gestion.model.Empresa;
import com.balancia.gestion.model.UserAccount;
import com.balancia.gestion.repository.EmpresaRepository;
import com.balancia.gestion.repository.UserAccountRepository;
import com.balancia.gestion.repository.UserCompanyAccessRepository;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class CompanyAuthorizationService {

    private final EmpresaRepository empresaRepository;
    private final UserAccountRepository userAccountRepository;
    private final UserCompanyAccessRepository userCompanyAccessRepository;

    public CompanyAuthorizationService(
        EmpresaRepository empresaRepository,
        UserAccountRepository userAccountRepository,
        UserCompanyAccessRepository userCompanyAccessRepository
    ) {
        this.empresaRepository = empresaRepository;
        this.userAccountRepository = userAccountRepository;
        this.userCompanyAccessRepository = userCompanyAccessRepository;
    }

    public List<Empresa> findAccessibleCompanies(Authentication authentication) {
        if (isAdministrator(authentication)) {
            return empresaRepository.findAllByOrderByRucAsc();
        }
        List<String> companyRucs = findAccessibleCompanyRucs(authentication);
        if (companyRucs.isEmpty()) {
            return List.of();
        }
        return empresaRepository.findAllByRucInOrderByRucAsc(companyRucs);
    }

    public List<String> findAccessibleCompanyRucs(Authentication authentication) {
        if (authentication == null || !authentication.isAuthenticated()) {
            return List.of();
        }
        if (isAdministrator(authentication)) {
            return empresaRepository.findAllByOrderByRucAsc().stream()
                .map(Empresa::getRuc)
                .toList();
        }

        UserAccount account = userAccountRepository.findByUsernameIgnoreCase(authentication.getName())
            .orElse(null);
        if (account == null || !account.isEnabled()) {
            return List.of();
        }
        if ("CLIENT".equals(account.getRole())) {
            return account.getClientCompanyRuc() == null
                ? List.of()
                : List.of(account.getClientCompanyRuc());
        }
        if ("OPERATOR".equals(account.getRole())) {
            return userCompanyAccessRepository.findCompanyRucsByUsername(account.getUsername());
        }
        return List.of();
    }

    public boolean canAccess(Authentication authentication, String companyRuc) {
        if (authentication == null || companyRuc == null) {
            return false;
        }
        return isAdministrator(authentication)
            || findAccessibleCompanyRucs(authentication).contains(companyRuc);
    }

    private boolean isAdministrator(Authentication authentication) {
        return authentication != null
            && authentication.isAuthenticated()
            && authentication.getAuthorities().stream()
                .anyMatch(authority -> "ROLE_ADMIN".equals(authority.getAuthority()));
    }
}
