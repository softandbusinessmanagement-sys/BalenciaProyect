package com.balancia.gestion;

import com.balancia.gestion.model.Empresa;
import com.balancia.gestion.model.UserAccount;
import com.balancia.gestion.model.UserCompanyAccess;
import com.balancia.gestion.repository.EmpresaRepository;
import com.balancia.gestion.repository.UserAccountRepository;
import com.balancia.gestion.repository.UserCompanyAccessRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.util.UUID;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.hasItem;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import com.jayway.jsonpath.JsonPath;

@AutoConfigureMockMvc
@SpringBootTest(properties = {
    "spring.datasource.url=jdbc:h2:mem:balancia_${random.uuid};DB_CLOSE_DELAY=-1",
    "balancia.bootstrap-admin.username=security-admin-test",
    "balancia.bootstrap-admin.password=test-password-long-enough"
})
class AccountingWorkflowIntegrationTests {

    private static final String PASSWORD = "test-password-long-enough";
    private static final String ADMIN = "security-admin-test";
    private static final String OPERATOR = "workflow-operator-test";
    private static final String CLIENT = "workflow-client-test";
    private static final String COMPANY_RUC = "20333333333";
    private static final String OTHER_RUC = "20444444444";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private EmpresaRepository empresaRepository;

    @Autowired
    private UserAccountRepository userAccountRepository;

    @Autowired
    private UserCompanyAccessRepository userCompanyAccessRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @BeforeEach
    void seedScopedActors() {
        empresaRepository.save(new Empresa(
            COMPANY_RUC, "Workflow Empresa SAC", "General", "Activa", "Operador",
            "2026-12-20", 0
        ));
        empresaRepository.save(new Empresa(
            OTHER_RUC, "Otra Empresa SAC", "General", "Activa", "Operador",
            "2026-12-20", 0
        ));
        UserAccount operator = userAccountRepository.findByUsernameIgnoreCase(OPERATOR)
            .orElseGet(() -> userAccountRepository.save(new UserAccount(
                OPERATOR, passwordEncoder.encode(PASSWORD), "OPERATOR", true, null
            )));
        userAccountRepository.findByUsernameIgnoreCase(CLIENT).orElseGet(() ->
            userAccountRepository.save(new UserAccount(
                CLIENT, passwordEncoder.encode(PASSWORD), "CLIENT", true, COMPANY_RUC
            )));
        if (!userCompanyAccessRepository.findCompanyRucsByUsername(OPERATOR).contains(COMPANY_RUC)) {
            userCompanyAccessRepository.save(new UserCompanyAccess(operator.getId(), COMPANY_RUC));
        }
    }

    @Test
    void manualCsvImportIsIdempotentAndStoresMechanicalFindingsAndProvenance() throws Exception {
        String originId = UUID.randomUUID().toString();
        MockHttpSession session = login(OPERATOR);

        MvcResult firstImport = mockMvc.perform(multipart("/api/empresas/{ruc}/importaciones", COMPANY_RUC)
                .file(csv("lote.csv", csvRow(originId, "120.00", "21.60", "150.00")))
                .session(session)
                .with(csrf()))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.inserted").value(1))
            .andExpect(jsonPath("$.skipped").value(0))
            .andExpect(jsonPath("$.vouchers[0].validationStatus").value("OBSERVADO"))
            .andExpect(jsonPath("$.vouchers[0].findings[0].ruleCode").value("AMOUNTS_CONSISTENT"))
            .andExpect(jsonPath("$.vouchers[0].source.origin").value("MANUAL_CSV"))
            .andExpect(jsonPath("$.vouchers[0].source.lineNumber").value(2))
            .andReturn();
        String importBody = firstImport.getResponse().getContentAsString();
        int voucherId = JsonPath.read(importBody, "$.vouchers[0].id");
        int findingId = JsonPath.read(importBody, "$.vouchers[0].findings[0].id");

        mockMvc.perform(multipart("/api/empresas/{ruc}/importaciones", COMPANY_RUC)
                .file(csv("repetido.csv", csvRow(originId, "120.00", "21.60", "150.00")))
                .session(session)
                .with(csrf()))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.inserted").value(0))
            .andExpect(jsonPath("$.skipped").value(1));

        mockMvc.perform(post("/api/comprobantes/{id}/resoluciones", voucherId)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"findingId\":" + findingId
                    + ",\"decision\":\"JUSTIFICADO\",\"reason\":\"Sustento revisado\","
                    + "\"evidenceReference\":\"doc-interno-1\"}")
                .session(session)
                .with(csrf()))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.resolvedBy").value(OPERATOR));

        mockMvc.perform(post("/api/comprobantes/{id}/validaciones", voucherId)
                .session(session)
                .with(csrf()))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.findings", hasSize(2)));

        mockMvc.perform(get("/api/comprobantes").session(session))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$", hasSize(1)))
            .andExpect(jsonPath("$[0].source.sourceSha256").isNotEmpty())
            .andExpect(jsonPath("$[0].findings[0].resolutions", hasSize(1)));
        mockMvc.perform(get("/api/comprobantes/{id}", voucherId).session(session))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.id").value(voucherId));
        mockMvc.perform(get("/api/importaciones").param("empresaRuc", COMPANY_RUC).session(session))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$[*].skipped", hasItem(1)));
    }

    @Test
    void operatorCannotImportForAnUnassignedCompanyAndMalformedRowsAreRejected() throws Exception {
        MockHttpSession session = login(OPERATOR);

        mockMvc.perform(multipart("/api/empresas/{ruc}/importaciones", OTHER_RUC)
                .file(csv("lote.csv", csvRow(UUID.randomUUID().toString(), "120.00", "21.60", "141.60")))
                .session(session)
                .with(csrf()))
            .andExpect(status().isNotFound());

        mockMvc.perform(multipart("/api/empresas/{ruc}/importaciones", COMPANY_RUC)
                .file(csv("mal.csv", "operation_type,period,counterparty_ruc,document_type,series,document_number,issue_date,currency,subtotal,tax,total,origin_id\n"
                    + "COMPRA,2026-12,20123456789,FACTURA,F001,9,fecha,PEN,1.00,0.18,1.18,bad"))
                .session(session)
                .with(csrf()))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.status").value("REJECTED"))
            .andExpect(jsonPath("$.rejected").value(1));
    }

    @Test
    void declarationRequiresDifferentAdminForApprovalAndManualEvidenceForPresentation() throws Exception {
        MockHttpSession operatorSession = login(OPERATOR);
        String create = """
            {"period":"2026-12","declarationType":"IGV","payload":{"baseImponible":"120.00","moneda":"PEN"}}
            """;

        MvcResult created = mockMvc.perform(post("/api/empresas/{ruc}/declaraciones", COMPANY_RUC)
                .contentType(MediaType.APPLICATION_JSON)
                .content(create)
                .session(operatorSession)
                .with(csrf()))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.status").value("BORRADOR"))
            .andExpect(jsonPath("$.currentVersion").value(1))
            .andReturn();
        Object declarationIdentifier = JsonPath.read(created.getResponse().getContentAsString(), "$.id");
        String declarationId = declarationIdentifier.toString();

        mockMvc.perform(post("/api/declaraciones/{id}/revision", declarationId)
                .session(operatorSession)
                .with(csrf()))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("PENDIENTE_APROBACION"));

        MockHttpSession adminSession = login(ADMIN);
        mockMvc.perform(post("/api/declaraciones/{id}/aprobacion", declarationId)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"decision\":\"APROBAR\",\"comment\":\"Revisión interna\"}")
                .session(adminSession)
                .with(csrf()))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("APROBADA"));

        mockMvc.perform(post("/api/declaraciones/{id}/presentaciones", declarationId)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"officialReference\":\"SOL-REF-001\",\"result\":\"PRESENTADA\","
                    + "\"presentedAt\":\"2026-12-17\",\"evidenceReference\":\"constancia-001\"}")
                .session(adminSession)
                .with(csrf()))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.status").value("PRESENTADA"))
            .andExpect(jsonPath("$.presentations[0].automaticSubmission").value(false));

        mockMvc.perform(get("/api/declaraciones/{id}", declarationId).session(adminSession))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.versions", hasSize(1)))
            .andExpect(jsonPath("$.approvals", hasSize(1)));
    }

    @Test
    void operatorCanAppendDeclarationVersionAndListOnlyAccessibleCompanyDeclarations() throws Exception {
        MockHttpSession operatorSession = login(OPERATOR);
        MvcResult created = mockMvc.perform(post("/api/empresas/{ruc}/declaraciones", COMPANY_RUC)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"period\":\"2026-12\",\"declarationType\":\"IGV\",\"payload\":{\"total\":\"1.00\"}}")
                .session(operatorSession)
                .with(csrf()))
            .andExpect(status().isCreated())
            .andReturn();
        int declarationId = JsonPath.read(created.getResponse().getContentAsString(), "$.id");

        mockMvc.perform(post("/api/declaraciones/{id}/versiones", declarationId)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"payload\":{\"total\":\"2.00\",\"nota\":\"versión corregida\"}}")
                .session(operatorSession)
                .with(csrf()))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.currentVersion").value(2))
            .andExpect(jsonPath("$.versions", hasSize(2)))
            .andExpect(jsonPath("$.versions[0].version").value(2));

        mockMvc.perform(get("/api/declaraciones").param("empresaRuc", COMPANY_RUC).session(operatorSession))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$[*].id", hasItem(declarationId)));
    }

    @Test
    void preparerCannotApproveOwnDeclarationAndClientsCannotReadInternalVouchers() throws Exception {
        MockHttpSession operatorSession = login(OPERATOR);
        MvcResult created = mockMvc.perform(post("/api/empresas/{ruc}/declaraciones", COMPANY_RUC)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"period\":\"2026-12\",\"declarationType\":\"IGV\",\"payload\":{\"total\":\"1.00\"}}")
                .session(operatorSession)
                .with(csrf()))
            .andExpect(status().isCreated())
            .andReturn();
        Object declarationIdentifier = JsonPath.read(created.getResponse().getContentAsString(), "$.id");
        String declarationId = declarationIdentifier.toString();

        mockMvc.perform(post("/api/declaraciones/{id}/revision", declarationId)
                .session(operatorSession)
                .with(csrf()))
            .andExpect(status().isOk());

        mockMvc.perform(post("/api/declaraciones/{id}/aprobacion", declarationId)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"decision\":\"APROBAR\",\"comment\":\"No puede autoaprobar\"}")
                .session(operatorSession)
                .with(csrf()))
            .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/auditoria").session(login(ADMIN)))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$[*].operation", hasItem(containsString("DECLARACION_ENVIADA_A_REVISION"))));

        mockMvc.perform(get("/api/comprobantes").session(login(CLIENT)))
            .andExpect(status().isForbidden());
    }

    @Test
    @Transactional
    void additionalMechanicalRulesFlagFutureDatesOutOfRangeTaxAndMissingIdentity() throws Exception {
        MockHttpSession session = login(OPERATOR);
        String body = "operation_type,period,counterparty_ruc,document_type,series,document_number,issue_date,currency,subtotal,tax,total,origin_id\n"
            + "COMPRA,2026-12,20123456789,FACTURA,F001,124,2099-01-15,PEN,10.00,20.00,30.00," + UUID.randomUUID() + "\n"
            + "COMPRA,2026-12,20123456789,FACTURA,F001,0,2026-12-03,PEN,10.00,1.80,11.80," + UUID.randomUUID() + "\n";

        mockMvc.perform(multipart("/api/empresas/{ruc}/importaciones", COMPANY_RUC)
                .file(csv("reglas.csv", body))
                .session(session)
                .with(csrf()))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.inserted").value(2))
            .andExpect(jsonPath("$.vouchers[0].findings[*].ruleCode", hasItem("ISSUE_DATE_NOT_FUTURE")))
            .andExpect(jsonPath("$.vouchers[0].findings[*].ruleCode", hasItem("TAX_AMOUNT_BOUNDS")))
            .andExpect(jsonPath("$.vouchers[0].findings[*].ruleCode", hasItem("ISSUE_DATE_IN_PERIOD")))
            .andExpect(jsonPath("$.vouchers[1].findings[*].ruleCode", hasItem("DOCUMENT_IDENTITY_COMPLETE")))
            .andExpect(jsonPath("$.vouchers[1].validationStatus").value("CON_ERROR"));
    }

    private MockMultipartFile csv(String name, String body) {
        return new MockMultipartFile(
            "archivo", name, "text/csv", body.getBytes(StandardCharsets.UTF_8)
        );
    }

    private String csvRow(String originId, String subtotal, String tax, String total) {
        return "operation_type,period,counterparty_ruc,document_type,series,document_number,issue_date,currency,subtotal,tax,total,origin_id\n"
            + "COMPRA,2026-12,20123456789,FACTURA,F001,123,2026-12-03,PEN,"
            + subtotal + "," + tax + "," + total + "," + originId + "\n";
    }

    private MockHttpSession login(String username) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/auth/login")
                .with(csrf())
                .param("username", username)
                .param("password", PASSWORD))
            .andExpect(status().isOk())
            .andReturn();
        return (MockHttpSession) result.getRequest().getSession(false);
    }
}
