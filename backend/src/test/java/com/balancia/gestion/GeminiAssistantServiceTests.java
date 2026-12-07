package com.balancia.gestion;

import com.balancia.gestion.service.AccountingWorkflowService;
import com.balancia.gestion.service.GeminiAssistantService;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.security.core.Authentication;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;

import java.net.URI;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.content;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

class GeminiAssistantServiceTests {

    private static final String COMPANY_RUC = "20123456789";
    private static final String PERIOD = "2026-12";

    @Test
    void asksGeminiStatelesslyAndReturnsTheModelText() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        AccountingWorkflowService workflow = mock(AccountingWorkflowService.class);
        Authentication actor = mock(Authentication.class);
        when(workflow.listVouchers(actor, COMPANY_RUC, PERIOD)).thenReturn(List.of());
        server.expect(requestTo(URI.create("https://generativelanguage.googleapis.com/v1/interactions")))
            .andExpect(method(HttpMethod.POST))
            .andExpect(header("x-goog-api-key", "test-key"))
            .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
            .andExpect(content().json("""
                {
                  "model": "gemini-4-hydrogen",
                  "store": false
                }
                """, false))
            .andRespond(withSuccess("""
                {
                  "status": "completed",
                  "steps": [
                    {
                      "type": "model_output",
                      "content": [{"type": "text", "text": "Revisa la observación con el comprobante."}]
                    }
                  ]
                }
                """, MediaType.APPLICATION_JSON));

        GeminiAssistantService service = new GeminiAssistantService(
            builder, workflow, "test-key", "gemini-4-hydrogen"
        );

        var response = service.ask(COMPANY_RUC, PERIOD, "Explica la observación", actor);

        assertEquals("Revisa la observación con el comprobante.", response.answer());
        assertEquals("gemini-4-hydrogen", response.model());
        assertTrue(response.requiresHumanReview());
        server.verify();
    }

    @Test
    void reportsMissingApiKeyWithoutCallingGemini() {
        AccountingWorkflowService workflow = mock(AccountingWorkflowService.class);
        Authentication actor = mock(Authentication.class);
        when(workflow.listVouchers(actor, COMPANY_RUC, PERIOD)).thenReturn(List.of());
        GeminiAssistantService service = new GeminiAssistantService(
            RestClient.builder(), workflow, " ", "gemini-4-hydrogen"
        );

        ResponseStatusException error = assertThrows(
            ResponseStatusException.class,
            () -> service.ask(COMPANY_RUC, PERIOD, "Pregunta", actor)
        );

        assertEquals(503, error.getStatusCode().value());
    }
}
