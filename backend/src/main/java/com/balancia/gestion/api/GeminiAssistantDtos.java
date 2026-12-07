package com.balancia.gestion.api;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public final class GeminiAssistantDtos {

    private GeminiAssistantDtos() {
    }

    public record AssistantRequest(
        @NotBlank @Pattern(regexp = "\\d{11}") String companyRuc,
        @Pattern(regexp = "\\d{4}-(0[1-9]|1[0-2])") String period,
        @NotBlank @Size(max = 1200) String question
    ) {
    }

    public record AssistantResponse(
        String answer,
        String model,
        String contextNotice,
        boolean requiresHumanReview
    ) {
    }
}
