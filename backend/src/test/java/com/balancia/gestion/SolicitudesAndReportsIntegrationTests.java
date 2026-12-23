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
import static org.hamcrest.Matchers.everyItem;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.is;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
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
class SolicitudesAndReportsIntegrationTests {

    private static final String DEMO_PASSWORD = "demo-password-very-secure-2026";
    private static final String RUC_ANDES = "20123456789";
    private static final String RUC_PACIFICO = "20678912345";

    @Autowired
    private MockMvc mockMvc;

    @Test
    void clientCreatesRequestAndOperatorRespondsWithAuditTrail() throws Exception {
        MockHttpSession clientSession = login(DemoSeedRunner.DEMO_CLIENT);

        MvcResult created = mockMvc.perform(post("/api/solicitudes")
                .session(clientSession)
                .with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"companyRuc":"20123456789","subject":"Consulta de prueba","message":"Necesito revisar el crédito fiscal del período."}
                    """))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.status").value("ABIERTA"))
            .andExpect(jsonPath("$.createdBy").value(DemoSeedRunner.DEMO_CLIENT))
            .andReturn();
        Number requestId = JsonPath.read(created.getResponse().getContentAsString(), "$.id");

        mockMvc.perform(get("/api/solicitudes").session(clientSession))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$[*].subject", hasItem("Consulta de prueba")));

        MockHttpSession operatorSession = login(DemoSeedRunner.DEMO_OPERATOR);
        mockMvc.perform(post("/api/solicitudes/{id}/respuesta", requestId)
                .session(operatorSession)
                .with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"response":"Revisado: la factura cumple los controles.","status":"RESUELTA"}
                    """))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("RESUELTA"))
            .andExpect(jsonPath("$.respondedBy").value(DemoSeedRunner.DEMO_OPERATOR));

        MockHttpSession adminSession = login(DemoSeedRunner.DEMO_ADMIN);
        mockMvc.perform(get("/api/auditoria")
                .session(adminSession)
                .param("entidad", "SOLICITUD"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$[*].operation", hasItem("SOLICITUD_CREADA")))
            .andExpect(jsonPath("$[*].operation", hasItem("SOLICITUD_RESPONDIDA")));
    }

    @Test
    void clientOnlySeesOwnCompanyRequestsAndCannotRespond() throws Exception {
        MockHttpSession clientSession = login(DemoSeedRunner.DEMO_CLIENT);

        mockMvc.perform(get("/api/solicitudes").session(clientSession))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$[*].companyRuc", everyItem(is(RUC_ANDES))));

        MvcResult created = mockMvc.perform(post("/api/solicitudes")
                .session(clientSession)
                .with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"companyRuc":"20123456789","subject":"Aislamiento entre empresas","message":"Verificación de alcance."}
                    """))
            .andExpect(status().isCreated())
            .andReturn();
        Number requestId = JsonPath.read(created.getResponse().getContentAsString(), "$.id");

        mockMvc.perform(post("/api/solicitudes/{id}/respuesta", requestId)
                .session(clientSession)
                .with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"response\":\"intento de cliente\",\"status\":\"RESUELTA\"}"))
            .andExpect(status().isForbidden());

        MockHttpSession otherOperator = login(DemoSeedRunner.DEMO_OPERATOR_SECONDARY);
        mockMvc.perform(get("/api/solicitudes").session(otherOperator))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$[*].companyRuc", everyItem(is(RUC_PACIFICO))));

        mockMvc.perform(post("/api/solicitudes/{id}/respuesta", requestId)
                .session(otherOperator)
                .with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"response\":\"intento ajeno\",\"status\":\"RESUELTA\"}"))
            .andExpect(status().isNotFound());
    }

    @Test
    void studioReportsAndBatchExportsAreScopedAndAudited() throws Exception {
        MockHttpSession adminSession = login(DemoSeedRunner.DEMO_ADMIN);

        mockMvc.perform(get("/api/reportes/comprobantes.csv").session(adminSession))
            .andExpect(status().isOk())
            .andExpect(content().string(containsString("RUC Empresa")))
            .andExpect(content().string(containsString(RUC_ANDES)));

        mockMvc.perform(get("/api/reportes/declaraciones.csv").session(adminSession))
            .andExpect(status().isOk())
            .andExpect(content().string(containsString("Versión Actual")));

        MockHttpSession clientSession = login(DemoSeedRunner.DEMO_CLIENT);
        mockMvc.perform(get("/api/reportes/comprobantes.csv").session(clientSession))
            .andExpect(status().isForbidden());

        MockHttpSession operatorSession = login(DemoSeedRunner.DEMO_OPERATOR);
        MvcResult history = mockMvc.perform(get("/api/importaciones").session(operatorSession))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$[0].id").exists())
            .andReturn();
        java.util.List<Integer> batchesWithRows = JsonPath.read(
            history.getResponse().getContentAsString(),
            "$[?(@.inserted > 0)].id"
        );
        Number batchId = batchesWithRows.get(0);

        MvcResult exported = mockMvc.perform(get("/api/importaciones/{id}/csv", batchId).session(operatorSession))
            .andExpect(status().isOk())
            .andExpect(content().string(containsString("operation_type,period,counterparty_ruc")))
            .andReturn();
        org.junit.jupiter.api.Assertions.assertTrue(
            exported.getResponse().getContentAsString().lines().count() > 1,
            "El CSV del lote debe incluir al menos un comprobante"
        );

        mockMvc.perform(get("/api/importaciones/{id}/csv", batchId).session(clientSession))
            .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/auditoria")
                .session(adminSession)
                .param("entidad", "REPORTE"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$[*].operation", hasItem("REPORTE_COMPROBANTES_EXPORTADO")));

        mockMvc.perform(get("/api/auditoria")
                .session(adminSession)
                .param("entidad", "IMPORTACION"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$[*].operation", hasItem("LOTE_EXPORTADO")));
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
