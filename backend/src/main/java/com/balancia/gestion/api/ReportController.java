package com.balancia.gestion.api;

import com.balancia.gestion.service.ReportService;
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
@RequestMapping("/api/reportes")
@PreAuthorize("hasAnyRole('ADMIN', 'OPERATOR')")
public class ReportController {

    private final ReportService reportService;

    public ReportController(ReportService reportService) {
        this.reportService = reportService;
    }

    @GetMapping(value = "/comprobantes.csv", produces = "text/csv;charset=UTF-8")
    public ResponseEntity<byte[]> vouchersCsv(
        @RequestParam(required = false) String empresaRuc,
        @RequestParam(required = false) String periodo,
        Authentication actor
    ) {
        String csv = reportService.exportVouchersCsv(actor, empresaRuc, periodo);
        String suffix = (periodo == null || periodo.isBlank()) ? "todos" : periodo.trim();
        return csvResponse(csv, "reporte-comprobantes-" + suffix + ".csv");
    }

    @GetMapping(value = "/declaraciones.csv", produces = "text/csv;charset=UTF-8")
    public ResponseEntity<byte[]> declarationsCsv(
        @RequestParam(required = false) String empresaRuc,
        Authentication actor
    ) {
        String csv = reportService.exportDeclarationsCsv(actor, empresaRuc);
        return csvResponse(csv, "reporte-declaraciones.csv");
    }

    private static ResponseEntity<byte[]> csvResponse(String csv, String filename) {
        return ResponseEntity.ok()
            .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"")
            .contentType(new MediaType("text", "csv", StandardCharsets.UTF_8))
            .body(csv.getBytes(StandardCharsets.UTF_8));
    }
}
