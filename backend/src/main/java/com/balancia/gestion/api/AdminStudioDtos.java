package com.balancia.gestion.api;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.List;

public final class AdminStudioDtos {

    private AdminStudioDtos() {
    }

    public record CreateCompanyRequest(
        @NotBlank @Pattern(regexp = "\\d{11}", message = "El RUC debe contener exactamente 11 dígitos.") String ruc,
        @NotBlank @Size(max = 255) String name,
        @NotBlank @Size(max = 80) String regime,
        @Size(max = 30) String due
    ) {
    }

    public record CompanyAdminResponse(
        String ruc,
        String name,
        String regime,
        String status,
        String operator,
        String due,
        int observations
    ) {
    }

    public record CreateUserRequest(
        @NotBlank @Pattern(regexp = "[A-Za-z0-9._-]{3,60}", message = "Usuario inválido (3-60 caracteres alfanuméricos, punto, guion o guion bajo).") String username,
        @NotBlank @Size(min = 12, max = 128, message = "La contraseña debe tener al menos 12 caracteres.") String password,
        @NotBlank @Pattern(regexp = "ADMIN|OPERATOR|CLIENT") String role,
        String clientCompanyRuc
    ) {
    }

    public record UpdateUserStatusRequest(@NotNull Boolean enabled) {
    }

    public record AssignmentRequest(
        @NotNull Long userId,
        @NotBlank @Pattern(regexp = "\\d{11}") String companyRuc
    ) {
    }

    public record UserSummaryResponse(
        Long id,
        String username,
        String role,
        boolean enabled,
        String clientCompanyRuc,
        List<String> assignedCompanies
    ) {
    }
}
