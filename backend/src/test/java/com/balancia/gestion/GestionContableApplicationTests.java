package com.balancia.gestion;

import com.balancia.gestion.model.Empresa;
import com.balancia.gestion.model.UserAccount;
import com.balancia.gestion.model.UserCompanyAccess;
import com.balancia.gestion.repository.EmpresaRepository;
import com.balancia.gestion.repository.UserAccountRepository;
import com.balancia.gestion.repository.UserCompanyAccessRepository;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@TestInstance(TestInstance.Lifecycle.PER_CLASS)
@AutoConfigureMockMvc
@SpringBootTest(properties = {
    "spring.datasource.url=jdbc:h2:mem:balancia_${random.uuid};DB_CLOSE_DELAY=-1",
    "balancia.bootstrap-admin.username=security-admin-test",
    "balancia.bootstrap-admin.password=test-password-long-enough"
})
class GestionContableApplicationTests {

    private static final String PASSWORD = "test-password-long-enough";
    private static final String ADMIN_USERNAME = "security-admin-test";
    private static final String OPERATOR_USERNAME = "security-operator-test";
    private static final String CLIENT_USERNAME = "security-client-test";
    private static final String DISABLED_USERNAME = "security-disabled-test";
    private static final String OPERATOR_COMPANY_RUC = "20987654321";
    private static final String CLIENT_COMPANY_RUC = "20111111111";
    private static final String OTHER_COMPANY_RUC = "20222222222";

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

    @BeforeAll
    void seedUsersAndCompanies() {
        empresaRepository.save(new Empresa(
            OPERATOR_COMPANY_RUC, "Empresa asignada SAC", "MYPE", "Pendiente", "Operador",
            "21 Dic", 3
        ));
        empresaRepository.save(new Empresa(
            CLIENT_COMPANY_RUC, "Empresa cliente SAC", "General", "Al día", "Operador",
            "22 Dic", 0
        ));
        empresaRepository.save(new Empresa(
            OTHER_COMPANY_RUC, "Empresa no asignada SAC", "General", "Al día", "Operador",
            "23 Dic", 0
        ));

        UserAccount bootstrappedAdmin = userAccountRepository.findByUsernameIgnoreCase(ADMIN_USERNAME).orElseThrow();
        if (bootstrappedAdmin.getPassword().equals("test-password-long-enough")) {
            throw new IllegalStateException("Bootstrap password was not hashed.");
        }
        UserAccount operator = userAccountRepository.save(new UserAccount(
            OPERATOR_USERNAME, passwordEncoder.encode(PASSWORD), "OPERATOR", true, null
        ));
        userAccountRepository.save(new UserAccount(
            CLIENT_USERNAME, passwordEncoder.encode(PASSWORD), "CLIENT", true, CLIENT_COMPANY_RUC
        ));
        userAccountRepository.save(new UserAccount(
            DISABLED_USERNAME, passwordEncoder.encode(PASSWORD), "OPERATOR", false, null
        ));
        userCompanyAccessRepository.save(new UserCompanyAccess(operator.getId(), OPERATOR_COMPANY_RUC));
    }

    @Test
    void bootstrapAdministratorCanAuthenticateWithHashedCredentials() throws Exception {
        MockHttpSession session = login(ADMIN_USERNAME);
        mockMvc.perform(get("/api/auth/me").session(session))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.role").value("ADMIN"));
    }

    @Test
    void healthEndpointRemainsPublic() throws Exception {
        mockMvc.perform(get("/api/health"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("UP"))
            .andExpect(jsonPath("$.service").value("gestion-contable"));
    }

    @Test
    void assistantWithoutApiKeyReturnsServiceUnavailableInsteadOfOpaqueForbidden() throws Exception {
        MockHttpSession session = login(ADMIN_USERNAME);
        mockMvc.perform(post("/api/ia/consultas")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"companyRuc\":\"20987654321\",\"period\":\"2026-12\",\"question\":\"Resume pendientes\"}")
                .session(session)
                .with(csrf()))
            .andExpect(status().isServiceUnavailable())
            .andExpect(jsonPath("$.message", containsString("Gemini no está configurado")));
    }

    @Test
    void protectedCompanyEndpointRejectsAnonymousRequests() throws Exception {
        mockMvc.perform(get("/api/empresas"))
            .andExpect(status().isUnauthorized());
    }

    @Test
    void invalidCredentialsDoNotCreateASession() throws Exception {
        mockMvc.perform(post("/api/auth/login")
                .with(csrf())
                .param("username", OPERATOR_USERNAME)
                .param("password", "incorrect-password"))
            .andExpect(status().isUnauthorized())
            .andExpect(jsonPath("$.error").value("unauthorized"));
    }

    @Test
    void disabledUsersCannotAuthenticate() throws Exception {
        mockMvc.perform(post("/api/auth/login")
                .with(csrf())
                .param("username", DISABLED_USERNAME)
                .param("password", PASSWORD))
            .andExpect(status().isUnauthorized());
    }

    @Test
    void csrfProtectionRejectsLoginWithoutToken() throws Exception {
        mockMvc.perform(post("/api/auth/login")
                .param("username", OPERATOR_USERNAME)
                .param("password", PASSWORD))
            .andExpect(status().isForbidden());
    }

    @Test
    void operatorSeesOnlyAssignedCompaniesAndCannotProbeAnotherCompany() throws Exception {
        MockHttpSession session = login(OPERATOR_USERNAME);

        mockMvc.perform(get("/api/empresas").session(session))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$", hasSize(1)))
            .andExpect(jsonPath("$[0].ruc").value(OPERATOR_COMPANY_RUC));

        mockMvc.perform(get("/api/empresas/{ruc}", OTHER_COMPANY_RUC).session(session))
            .andExpect(status().isNotFound());

        mockMvc.perform(get("/api/empresas/{ruc}", OPERATOR_COMPANY_RUC).session(session))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.ruc").value(OPERATOR_COMPANY_RUC));
    }

    @Test
    void clientAccountIsBoundToExactlyItsSingleCompany() throws Exception {
        MockHttpSession session = login(CLIENT_USERNAME);

        mockMvc.perform(get("/api/auth/me").session(session))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.role").value("CLIENT"))
            .andExpect(jsonPath("$.companies", hasItem(CLIENT_COMPANY_RUC)));

        mockMvc.perform(get("/api/empresas").session(session))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$", hasSize(1)))
            .andExpect(jsonPath("$[0].ruc").value(CLIENT_COMPANY_RUC))
            .andExpect(jsonPath("$[0].operator").doesNotExist())
            .andExpect(jsonPath("$[0].observations").doesNotExist());
    }

    @Test
    void administratorCanSeeCompaniesButOtherRolesCannotAccessUnscopedDemoData() throws Exception {
        MockHttpSession adminSession = login(ADMIN_USERNAME);
        mockMvc.perform(get("/api/empresas").session(adminSession))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$[*].ruc", hasItem(OPERATOR_COMPANY_RUC)))
            .andExpect(jsonPath("$[*].ruc", hasItem(CLIENT_COMPANY_RUC)));

        mockMvc.perform(get("/api/dashboard").session(login(OPERATOR_USERNAME)))
            .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/comprobantes").session(login(CLIENT_USERNAME)))
            .andExpect(status().isForbidden());
    }

    @Test
    void logoutInvalidatesTheSession() throws Exception {
        MockHttpSession session = login(OPERATOR_USERNAME);
        mockMvc.perform(post("/api/auth/logout").with(csrf()).session(session))
            .andExpect(status().isNoContent());

        mockMvc.perform(get("/api/auth/me").session(session))
            .andExpect(status().isUnauthorized());
    }

    private MockHttpSession login(String username) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/auth/login")
                .with(csrf())
                .param("username", username)
                .param("password", PASSWORD))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.authenticated").value(true))
            .andReturn();

        return (MockHttpSession) result.getRequest().getSession(false);
    }
}
