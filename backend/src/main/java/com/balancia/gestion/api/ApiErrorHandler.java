package com.balancia.gestion.api;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.server.ResponseStatusException;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Devuelve mensajes de error legibles para la interfaz sin exponer trazas ni
 * detalles internos. Los mensajes provienen de excepciones que el propio
 * backend lanza con un motivo pensado para el usuario.
 */
@RestControllerAdvice
public class ApiErrorHandler {

    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<Map<String, Object>> handleStatus(ResponseStatusException exception) {
        String message = exception.getReason() != null && !exception.getReason().isBlank()
            ? exception.getReason()
            : "No se pudo completar la solicitud.";
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("error", exception.getStatusCode().is5xxServerError() ? "server_error" : "request_error");
        body.put("message", message);
        return ResponseEntity.status(exception.getStatusCode()).body(body);
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<Map<String, Object>> handleValidation(MethodArgumentNotValidException exception) {
        String message = exception.getBindingResult().getFieldErrors().stream()
            .map(error -> error.getField() + ": " + error.getDefaultMessage())
            .findFirst()
            .orElse("Revisa los datos enviados.");
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("error", "validation_error");
        body.put("message", message);
        return ResponseEntity.badRequest().body(body);
    }
}
