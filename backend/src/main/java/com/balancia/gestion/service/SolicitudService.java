package com.balancia.gestion.service;

import com.balancia.gestion.api.SolicitudDtos.CreateSolicitudRequest;
import com.balancia.gestion.api.SolicitudDtos.RespondSolicitudRequest;
import com.balancia.gestion.api.SolicitudDtos.SolicitudResponse;
import com.balancia.gestion.model.AuditEvent;
import com.balancia.gestion.model.Solicitud;
import com.balancia.gestion.repository.AuditEventRepository;
import com.balancia.gestion.repository.SolicitudRepository;
import com.balancia.gestion.security.CompanyAuthorizationService;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Locale;
import java.util.Set;

@Service
public class SolicitudService {

    private static final Set<String> RESPONSE_STATUSES = Set.of("EN_REVISION", "RESUELTA", "CERRADA");

    private final SolicitudRepository solicitudRepository;
    private final CompanyAuthorizationService companyAuthorizationService;
    private final AuditEventRepository auditEventRepository;

    public SolicitudService(
        SolicitudRepository solicitudRepository,
        CompanyAuthorizationService companyAuthorizationService,
        AuditEventRepository auditEventRepository
    ) {
        this.solicitudRepository = solicitudRepository;
        this.companyAuthorizationService = companyAuthorizationService;
        this.auditEventRepository = auditEventRepository;
    }

    public List<SolicitudResponse> list(Authentication actor, String status) {
        List<String> companyRucs = companyAuthorizationService.findAccessibleCompanyRucs(actor);
        if (companyRucs.isEmpty()) {
            return List.of();
        }
        String normalizedStatus = normalize(status);
        return solicitudRepository.findAllByCompanyRucInOrderByCreatedAtDesc(companyRucs).stream()
            .filter(solicitud -> normalizedStatus == null || normalizedStatus.equals(solicitud.getStatus()))
            .map(SolicitudService::toResponse)
            .toList();
    }

    @Transactional
    public SolicitudResponse create(Authentication actor, CreateSolicitudRequest request) {
        String companyRuc = request.companyRuc().trim();
        if (!companyAuthorizationService.canAccess(actor, companyRuc)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "No se encontró la empresa indicada.");
        }
        Solicitud saved = solicitudRepository.save(new Solicitud(
            companyRuc,
            request.subject().trim(),
            request.message().trim(),
            "ABIERTA",
            actor.getName()
        ));
        recordAudit(
            actor.getName(),
            companyRuc,
            saved.getId(),
            "SOLICITUD_CREADA",
            null,
            "asunto=" + abbreviate(saved.getSubject()) + ";estado=ABIERTA"
        );
        return toResponse(saved);
    }

    @Transactional
    public SolicitudResponse respond(Authentication actor, Long id, RespondSolicitudRequest request) {
        Solicitud solicitud = solicitudRepository.findById(id)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "No se encontró la solicitud."));
        if (!companyAuthorizationService.canAccess(actor, solicitud.getCompanyRuc())) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "No se encontró la solicitud.");
        }

        String status = normalize(request.status());
        if (status == null) {
            status = "RESUELTA";
        }
        if (!RESPONSE_STATUSES.contains(status)) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "El estado debe ser EN_REVISION, RESUELTA o CERRADA."
            );
        }

        String before = "estado=" + solicitud.getStatus();
        solicitud.respond(request.response().trim(), status, actor.getName());
        Solicitud saved = solicitudRepository.save(solicitud);
        recordAudit(
            actor.getName(),
            saved.getCompanyRuc(),
            saved.getId(),
            "SOLICITUD_RESPONDIDA",
            before,
            "estado=" + status + ";respondida_por=" + actor.getName()
        );
        return toResponse(saved);
    }

    private void recordAudit(
        String actor,
        String companyRuc,
        Long entityId,
        String operation,
        String beforeValues,
        String afterValues
    ) {
        auditEventRepository.save(new AuditEvent(
            actor, companyRuc, "SOLICITUD", String.valueOf(entityId), operation, beforeValues, afterValues
        ));
    }

    private static String normalize(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        return value.trim().toUpperCase(Locale.ROOT);
    }

    private static String abbreviate(String value) {
        return value.length() <= 80 ? value : value.substring(0, 77) + "...";
    }

    private static SolicitudResponse toResponse(Solicitud solicitud) {
        return new SolicitudResponse(
            solicitud.getId(),
            solicitud.getCompanyRuc(),
            solicitud.getSubject(),
            solicitud.getMessage(),
            solicitud.getStatus(),
            solicitud.getCreatedBy(),
            solicitud.getResponse(),
            solicitud.getRespondedBy(),
            solicitud.getCreatedAt(),
            solicitud.getUpdatedAt()
        );
    }
}
