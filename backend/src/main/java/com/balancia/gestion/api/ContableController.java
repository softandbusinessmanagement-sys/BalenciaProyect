package com.balancia.gestion.api;

import com.balancia.gestion.model.Empresa;
import com.balancia.gestion.repository.EmpresaRepository;
import com.balancia.gestion.security.CompanyAuthorizationService;
import com.balancia.gestion.service.AccountingWorkflowService;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class ContableController {

    private final EmpresaRepository empresaRepository;
    private final CompanyAuthorizationService companyAuthorizationService;
    private final AccountingWorkflowService accountingWorkflowService;

    public ContableController(
        EmpresaRepository empresaRepository,
        CompanyAuthorizationService companyAuthorizationService,
        AccountingWorkflowService accountingWorkflowService
    ) {
        this.empresaRepository = empresaRepository;
        this.companyAuthorizationService = companyAuthorizationService;
        this.accountingWorkflowService = accountingWorkflowService;
    }

    @GetMapping("/health")
    public ResponseEntity<Map<String, String>> health() {
        return ResponseEntity.ok(Map.of("status", "UP", "service", "gestion-contable"));
    }

    @GetMapping("/empresas")
    public List<Map<String, Object>> empresas(Authentication authentication) {
        return companyAuthorizationService.findAccessibleCompanies(authentication).stream()
            .map(empresa -> toCompanyResponse(empresa, authentication))
            .toList();
    }

    @GetMapping("/empresas/{ruc}")
    public ResponseEntity<Map<String, Object>> empresa(
        @PathVariable String ruc,
        Authentication authentication
    ) {
        if (!companyAuthorizationService.canAccess(authentication, ruc)) {
            return ResponseEntity.notFound().build();
        }
        return empresaRepository.findById(ruc)
            .map(empresa -> toCompanyResponse(empresa, authentication))
            .map(ResponseEntity::ok)
            .orElseGet(() -> ResponseEntity.notFound().build());
    }

    private Map<String, Object> toCompanyResponse(Empresa empresa, Authentication authentication) {
        boolean client = authentication.getAuthorities().stream()
            .anyMatch(authority -> "ROLE_CLIENT".equals(authority.getAuthority()));
        if (client) {
            return Map.of(
                "ruc", empresa.getRuc(),
                "name", empresa.getName(),
                "regime", empresa.getRegime()
            );
        }
        return Map.of(
            "ruc", empresa.getRuc(),
            "name", empresa.getName(),
            "regime", empresa.getRegime(),
            "status", empresa.getStatus(),
            "operator", empresa.getOperator(),
            "due", empresa.getDue(),
            "observations", empresa.getObservations()
        );
    }

    @GetMapping("/dashboard")
    @PreAuthorize("hasRole('ADMIN')")
    public Map<String, Object> dashboard() {
        return accountingWorkflowService.dashboardSummary();
    }
}
