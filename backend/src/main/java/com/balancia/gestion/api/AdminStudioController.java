package com.balancia.gestion.api;

import com.balancia.gestion.api.AdminStudioDtos.AssignmentRequest;
import com.balancia.gestion.api.AdminStudioDtos.CompanyAdminResponse;
import com.balancia.gestion.api.AdminStudioDtos.CreateCompanyRequest;
import com.balancia.gestion.api.AdminStudioDtos.CreateUserRequest;
import com.balancia.gestion.api.AdminStudioDtos.UpdateUserStatusRequest;
import com.balancia.gestion.api.AdminStudioDtos.UserSummaryResponse;
import com.balancia.gestion.service.AdminStudioService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/admin")
@PreAuthorize("hasRole('ADMIN')")
public class AdminStudioController {

    private final AdminStudioService adminStudioService;

    public AdminStudioController(AdminStudioService adminStudioService) {
        this.adminStudioService = adminStudioService;
    }

    @PostMapping("/empresas")
    public ResponseEntity<CompanyAdminResponse> createCompany(
        @Valid @RequestBody CreateCompanyRequest request,
        Authentication authentication
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(adminStudioService.createCompany(request, authentication));
    }

    @GetMapping("/usuarios")
    public List<UserSummaryResponse> listUsers() {
        return adminStudioService.listUsers();
    }

    @PostMapping("/usuarios")
    public ResponseEntity<UserSummaryResponse> createUser(
        @Valid @RequestBody CreateUserRequest request,
        Authentication authentication
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(adminStudioService.createUser(request, authentication));
    }

    @PostMapping("/usuarios/{id}/estado")
    public UserSummaryResponse updateStatus(
        @PathVariable Long id,
        @Valid @RequestBody UpdateUserStatusRequest request,
        Authentication authentication
    ) {
        return adminStudioService.updateUserStatus(id, request.enabled(), authentication);
    }

    @PostMapping("/asignaciones")
    public UserSummaryResponse assign(
        @Valid @RequestBody AssignmentRequest request,
        Authentication authentication
    ) {
        return adminStudioService.assignOperatorToCompany(request.userId(), request.companyRuc(), authentication);
    }

    @DeleteMapping("/asignaciones")
    public UserSummaryResponse unassign(
        @Valid @RequestBody AssignmentRequest request,
        Authentication authentication
    ) {
        return adminStudioService.unassignOperatorFromCompany(request.userId(), request.companyRuc(), authentication);
    }
}
