package com.balancia.gestion;

import com.balancia.gestion.config.DemoSeedRunner;
import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.not;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@AutoConfigureMockMvc
@SpringBootTest(properties = {
    "spring.datasource.url=jdbc:h2:mem:balancia_${random.uuid};DB_CLOSE_DELAY=-1",
    "balancia.demo.enabled=true",
    "balancia.demo.password=demo-password-very-secure-2026"
})
class AdminAndClientPortalIntegrationTests {

    private static final String DEMO_PASSWORD = "demo-password-very-secure-2026";

    @Autowired
    private MockMvc mockMvc;

    @Test
    void adminCanManageCompaniesUsersAssignmentsAndFilterAuditTrail() throws Exception {
        MockHttpSession adminSession = login(DemoSeedRunner.DEMO_ADMIN);

        mockMvc.perform(post("/api/admin/empresas")
                .session(adminSession)
                .with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"ruc":"20608877665","name":" Agroindustrias Valle SAC ","regime":"MYPE Tributario","due":"19 Ene"}
                    """))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.ruc").value("20608877665"))
            .andExpect(jsonPath("$.operator").value("Por asignar"));

        MvcResult userCreated = mockMvc.perform(post("/api/admin/usuarios")
                .session(adminSession)
                .with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"username":"operador.valle","password":"operador-valle-password-2026","role":"OPERATOR"}
                    """))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.username").value("operador.valle"))
            .andExpect(jsonPath("$.passwordHash").doesNotExist())
            .andReturn();

        Number userId = JsonPath.read(userCreated.getResponse().getContentAsString(), "$.id");

        mockMvc.perform(post("/api/admin/asignaciones")
                .session(adminSession)
                .with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"userId\":" + userId + ",\"companyRuc\":\"20608877665\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.assignedCompanies", hasItem("20608877665")));

        mockMvc.perform(delete("/api/admin/asignaciones")
                .session(adminSession)
                .with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"userId\":" + userId + ",\"companyRuc\":\"20608877665\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.assignedCompanies", not(hasItem("20608877665"))));

        mockMvc.perform(post("/api/admin/usuarios/{id}/estado", userId)
                .session(adminSession)
                .with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"enabled\":false}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.enabled").value(false));

        mockMvc.perform(get("/api/auditoria")
                .session(adminSession)
                .param("entidad", "ASIGNACION")
                .param("empresaRuc", "20608877665"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$[*].operation", hasItem("EMPRESA_ASIGNADA_OPERADOR")))
            .andExpect(jsonPath("$[*].operation", hasItem("EMPRESA_DESASIGNADA_OPERADOR")));
    }

    @Test
    void clientPortalExposesOnlyPublishedCompanyDataAndAuditsCsvExport() throws Exception {
        MockHttpSession clientSession = login(DemoSeedRunner.DEMO_CLIENT);

        mockMvc.perform(get("/api/portal/resumen").session(clientSession))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.company.ruc").value("20123456789"))
            .andExpect(jsonPath("$.vouchers[0].operationalStatus").exists())
            .andExpect(jsonPath("$.vouchers[0].findings").doesNotExist())
            .andExpect(jsonPath("$.declarations[*].status", hasItem("PRESENTADA")))
            .andExpect(jsonPath("$.declarations[*].status", not(hasItem("PENDIENTE_APROBACION"))))
            .andExpect(jsonPath("$.declarations[*].status", not(hasItem("BORRADOR"))));

        mockMvc.perform(get("/api/portal/reporte.csv").session(clientSession))
            .andExpect(status().isOk())
            .andExpect(content().string(containsString("Comercial Andes SAC")))
            .andExpect(content().string(containsString("E001,000891")));

        mockMvc.perform(get("/api/admin/usuarios").session(clientSession))
            .andExpect(status().isForbidden());

        MockHttpSession adminSession = login(DemoSeedRunner.DEMO_ADMIN);
        mockMvc.perform(get("/api/auditoria")
                .session(adminSession)
                .param("entidad", "PORTAL_CLIENTE"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$[*].operation", hasItem("REPORTE_CLIENTE_EXPORTADO")));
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
