package com.balancia.gestion.api;

import com.balancia.gestion.config.DemoSeedRunner;
import com.balancia.gestion.security.CompanyAuthorizationService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final CompanyAuthorizationService companyAuthorizationService;
    private final boolean demoEnabled;

    public AuthController(
        CompanyAuthorizationService companyAuthorizationService,
        @Value("${balancia.demo.enabled:false}") boolean demoEnabled
    ) {
        this.companyAuthorizationService = companyAuthorizationService;
        this.demoEnabled = demoEnabled;
    }

    @GetMapping("/csrf")
    public Map<String, String> csrf(CsrfToken csrfToken) {
        return Map.of("token", csrfToken.getToken(), "headerName", csrfToken.getHeaderName());
    }

    @GetMapping("/demo-info")
    public Map<String, Object> demoInfo() {
        if (!demoEnabled) {
            return Map.of("demoMode", false, "accounts", List.of());
        }
        return Map.of(
            "demoMode", true,
            "accounts", DemoSeedRunner.DEMO_ACCOUNTS_SUMMARY
        );
    }

    @GetMapping("/me")
    public Map<String, Object> currentUser(Authentication authentication) {
        String role = authentication.getAuthorities().stream()
            .map(GrantedAuthority::getAuthority)
            .filter(authority -> authority.startsWith("ROLE_"))
            .map(authority -> authority.substring("ROLE_".length()))
            .findFirst()
            .orElse("UNKNOWN");
        List<String> companies = companyAuthorizationService.findAccessibleCompanyRucs(authentication);

        return Map.of(
            "username", authentication.getName(),
            "role", role,
            "companies", companies
        );
    }
}
