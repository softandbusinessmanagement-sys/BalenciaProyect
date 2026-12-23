package com.balancia.gestion.api;

import com.balancia.gestion.api.SolicitudDtos.CreateSolicitudRequest;
import com.balancia.gestion.api.SolicitudDtos.RespondSolicitudRequest;
import com.balancia.gestion.api.SolicitudDtos.SolicitudResponse;
import com.balancia.gestion.service.SolicitudService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/solicitudes")
public class SolicitudController {

    private final SolicitudService solicitudService;

    public SolicitudController(SolicitudService solicitudService) {
        this.solicitudService = solicitudService;
    }

    @GetMapping
    public List<SolicitudResponse> list(
        @RequestParam(required = false) String estado,
        Authentication actor
    ) {
        return solicitudService.list(actor, estado);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public SolicitudResponse create(
        @Valid @RequestBody CreateSolicitudRequest request,
        Authentication actor
    ) {
        return solicitudService.create(actor, request);
    }

    @PostMapping("/{id}/respuesta")
    @PreAuthorize("hasAnyRole('ADMIN', 'OPERATOR')")
    public SolicitudResponse respond(
        @PathVariable Long id,
        @Valid @RequestBody RespondSolicitudRequest request,
        Authentication actor
    ) {
        return solicitudService.respond(actor, id, request);
    }
}
