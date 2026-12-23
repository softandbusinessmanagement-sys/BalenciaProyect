package com.balancia.gestion.api;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.time.Instant;

public final class SolicitudDtos {

    private SolicitudDtos() {
    }

    public record SolicitudResponse(
        Long id,
        String companyRuc,
        String subject,
        String message,
        String status,
        String createdBy,
        String response,
        String respondedBy,
        Instant createdAt,
        Instant updatedAt
    ) {
    }

    public record CreateSolicitudRequest(
        @NotBlank(message = "obligatorio")
        @Pattern(regexp = "\\d{11}", message = "debe tener 11 dígitos")
        String companyRuc,
        @NotBlank(message = "obligatorio")
        @Size(max = 160, message = "máximo 160 caracteres")
        String subject,
        @NotBlank(message = "obligatorio")
        @Size(max = 4000, message = "máximo 4000 caracteres")
        String message
    ) {
    }

    public record RespondSolicitudRequest(
        @NotBlank(message = "obligatorio")
        @Size(max = 4000, message = "máximo 4000 caracteres")
        String response,
        @Pattern(regexp = "EN_REVISION|RESUELTA|CERRADA", message = "debe ser EN_REVISION, RESUELTA o CERRADA")
        String status
    ) {
    }
}
