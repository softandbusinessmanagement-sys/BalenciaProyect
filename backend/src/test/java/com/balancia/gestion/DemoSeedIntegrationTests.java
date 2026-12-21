package com.balancia.gestion;

import com.balancia.gestion.config.DemoSeedRunner;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.hamcrest.Matchers.greaterThanOrEqualTo;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@AutoConfigureMockMvc
@SpringBootTest(properties = {
    "spring.datasource.url=jdbc:h2:mem:balancia_${random.uuid};DB_CLOSE_DELAY=-1",
    "balancia.demo.enabled=true",
    "balancia.demo.password=demo-password-very-secure-2026",
    "balancia.cors.allowed-origins=http://localhost:5173,https://*.vercel.app"
})
class DemoSeedIntegrationTests {

    private static final String DEMO_PASSWORD = "demo-password-very-secure-2026";

    @Autowired
    private MockMvc mockMvc;

    @Test
    void demoSeedProvisionsRolesWorkflowsAuditAndCorsOrigins() throws Exception {
        mockMvc.perform(get("/api/auth/demo-info"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.demoMode").value(true))
            .andExpect(jsonPath("$.accounts", hasSize(4)))
            .andExpect(jsonPath("$.accounts[*].username", hasItem(DemoSeedRunner.DEMO_ADMIN)))
            .andExpect(jsonPath("$.accounts[0].password").doesNotExist());

        mockMvc.perform(options("/api/auth/login")
                .header("Origin", "https://balancia-demo-preview.vercel.app")
                .header("Access-Control-Request-Method", "POST"))
            .andExpect(status().isOk())
            .andExpect(header().string("Access-Control-Allow-Origin", "https://balancia-demo-preview.vercel.app"));

        MockHttpSession adminSession = login(DemoSeedRunner.DEMO_ADMIN);
        mockMvc.perform(get("/api/dashboard").session(adminSession))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.empresasActivas", greaterThanOrEqualTo(3)))
            .andExpect(jsonPath("$.aprobacionesPendientes", greaterThanOrEqualTo(1)));

        mockMvc.perform(get("/api/auditoria").session(adminSession))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$[*].operation", hasItem("SESION_INICIADA")))
            .andExpect(jsonPath("$[*].operation", hasItem("PRESENTACION_MANUAL_REGISTRADA")));

        MockHttpSession operatorSession = login(DemoSeedRunner.DEMO_OPERATOR);
        mockMvc.perform(get("/api/comprobantes").session(operatorSession))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$", hasSize(6)));

        MockHttpSession clientSession = login(DemoSeedRunner.DEMO_CLIENT);
        mockMvc.perform(get("/api/empresas").session(clientSession))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$", hasSize(1)))
            .andExpect(jsonPath("$[0].ruc").value("20123456789"));
    }

    private MockHttpSession login(String username) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/auth/login")
                .with(csrf())
                .param("username", username)
                .param("password", DEMO_PASSWORD))
            .andExpect(status().isOk())
            .andReturn();
        return (MockHttpSession) result.getRequest().getSession(false);
    }
}
