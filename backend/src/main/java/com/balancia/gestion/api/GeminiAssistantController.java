package com.balancia.gestion.api;

import com.balancia.gestion.api.GeminiAssistantDtos.AssistantRequest;
import com.balancia.gestion.api.GeminiAssistantDtos.AssistantResponse;
import com.balancia.gestion.service.GeminiAssistantService;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.security.core.Authentication;

@RestController
@RequestMapping("/api/ia")
@PreAuthorize("hasAnyRole('ADMIN', 'OPERATOR')")
public class GeminiAssistantController {

    private final GeminiAssistantService assistantService;

    public GeminiAssistantController(GeminiAssistantService assistantService) {
        this.assistantService = assistantService;
    }

    @PostMapping("/consultas")
    public AssistantResponse ask(
        @Valid @RequestBody AssistantRequest request,
        Authentication authentication
    ) {
        return assistantService.ask(
            request.companyRuc(), request.period(), request.question(), authentication
        );
    }
}
