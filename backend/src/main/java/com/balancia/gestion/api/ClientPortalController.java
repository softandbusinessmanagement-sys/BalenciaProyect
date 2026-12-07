package com.balancia.gestion.api;

import com.balancia.gestion.api.ClientPortalDtos.ClientPortalResponse;
import com.balancia.gestion.service.ClientPortalService;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.nio.charset.StandardCharsets;

@RestController
@RequestMapping("/api/portal")
@PreAuthorize("hasRole('CLIENT')")
public class ClientPortalController {

    private final ClientPortalService clientPortalService;

    public ClientPortalController(ClientPortalService clientPortalService) {
        this.clientPortalService = clientPortalService;
    }

    @GetMapping("/resumen")
    public ClientPortalResponse summary(
        @RequestParam(required = false) String periodo,
        Authentication authentication
    ) {
        return clientPortalService.getSummary(authentication, periodo);
    }

    @GetMapping(value = "/reporte.csv", produces = "text/csv;charset=UTF-8")
    public ResponseEntity<byte[]> downloadCsvReport(
        @RequestParam(required = false) String periodo,
        Authentication authentication
    ) {
        String csv = clientPortalService.exportCsvReport(authentication, periodo);
        String suffix = (periodo == null || periodo.isBlank()) ? "completo" : periodo.trim();
        return ResponseEntity.ok()
            .header(HttpHeaders.CONTENT_DISPOSITION,
                "attachment; filename=\"reporte-empresa-" + suffix + ".csv\"")
            .contentType(new MediaType("text", "csv", StandardCharsets.UTF_8))
            .body(csv.getBytes(StandardCharsets.UTF_8));
    }
}
