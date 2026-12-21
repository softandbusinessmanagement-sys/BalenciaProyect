package com.balancia.gestion.config;

import com.balancia.gestion.model.AuditEvent;
import com.balancia.gestion.repository.AuditEventRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.csrf.CookieCsrfTokenRepository;
import org.springframework.security.web.csrf.CsrfTokenRequestAttributeHandler;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.Arrays;
import java.util.List;
import java.util.Locale;

@Configuration
@EnableMethodSecurity
public class SecurityConfig {

    private final AuditEventRepository auditEventRepository;
    private final List<String> allowedOriginPatterns;

    public SecurityConfig(
        AuditEventRepository auditEventRepository,
        @Value("${balancia.cors.allowed-origins:http://localhost:5173,http://127.0.0.1:5173}") String allowedOriginsRaw
    ) {
        this.auditEventRepository = auditEventRepository;
        List<String> parsed = Arrays.stream(allowedOriginsRaw.split(","))
            .map(String::trim)
            .filter(origin -> !origin.isEmpty())
            .toList();
        this.allowedOriginPatterns = parsed.isEmpty() ? List.of("http://localhost:5173") : parsed;
    }

    @Bean
    SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
            .cors(cors -> cors.configurationSource(corsConfigurationSource()))
            .csrf(csrf -> csrf
                .csrfTokenRepository(CookieCsrfTokenRepository.withHttpOnlyFalse())
                .csrfTokenRequestHandler(new CsrfTokenRequestAttributeHandler()))
            .authorizeHttpRequests(auth -> auth
                .requestMatchers(HttpMethod.GET, "/api/health", "/api/auth/csrf", "/api/auth/demo-info").permitAll()
                .requestMatchers(HttpMethod.POST, "/api/auth/login").permitAll()
                /* El despacho interno de errores debe ser accesible: si no,
                   cualquier ResponseStatusException se convierte en un 403 opaco. */
                .requestMatchers("/error").permitAll()
                .requestMatchers("/api/**").authenticated()
                .anyRequest().denyAll())
            .exceptionHandling(exceptions -> exceptions
                .authenticationEntryPoint((request, response, exception) ->
                    writeJson(response, 401,
                        "{\"error\":\"unauthorized\",\"message\":\"Se requiere una sesión válida.\"}"))
                .accessDeniedHandler((request, response, exception) ->
                    writeJson(response, 403,
                        "{\"error\":\"forbidden\",\"message\":\"No cuenta con autorización para esta operación.\"}")))
            .sessionManagement(session -> session
                .sessionFixation(fixation -> fixation.changeSessionId()))
            .formLogin(form -> form
                .loginProcessingUrl("/api/auth/login")
                .usernameParameter("username")
                .passwordParameter("password")
                .successHandler((request, response, authentication) -> {
                    recordSecurityAudit(authentication.getName(), "SESION_INICIADA",
                        "estado=ANONIMO", "estado=AUTENTICADO;rol=" + extractRole(authentication));
                    writeJson(response, 200, "{\"authenticated\":true}");
                })
                .failureHandler((request, response, exception) -> {
                    String attempted = sanitizeActor(request.getParameter("username"));
                    recordSecurityAudit(attempted, "INTENTO_LOGIN_FALLIDO",
                        "estado=ANONIMO", "resultado=RECHAZADO");
                    writeJson(response, 401,
                        "{\"error\":\"unauthorized\",\"message\":\"Credenciales inválidas.\"}");
                }))
            .logout(logout -> logout
                .logoutUrl("/api/auth/logout")
                .invalidateHttpSession(true)
                .clearAuthentication(true)
                .deleteCookies("JSESSIONID", "XSRF-TOKEN")
                .logoutSuccessHandler((request, response, authentication) -> {
                    if (authentication != null && authentication.getName() != null) {
                        recordSecurityAudit(authentication.getName(), "SESION_CERRADA",
                            "estado=AUTENTICADO", "estado=CERRADA");
                    }
                    response.setStatus(204);
                }));

        return http.build();
    }

    @Bean
    PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder(12);
    }

    @Bean
    CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration configuration = new CorsConfiguration();
        configuration.setAllowedOriginPatterns(allowedOriginPatterns);
        configuration.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        configuration.setAllowedHeaders(List.of("Content-Type", "X-XSRF-TOKEN", "X-Requested-With"));
        configuration.setAllowCredentials(true);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/api/**", configuration);
        return source;
    }

    private void recordSecurityAudit(String actor, String operation, String before, String after) {
        try {
            auditEventRepository.save(new AuditEvent(
                actor, null, "SEGURIDAD", actor, operation, before, after
            ));
        } catch (RuntimeException ignored) {
            // Do not block authentication/logout if audit table is unavailable in isolated slices.
        }
    }

    private static String sanitizeActor(String rawUsername) {
        if (rawUsername == null || rawUsername.isBlank()) {
            return "desconocido";
        }
        String trimmed = rawUsername.trim().toLowerCase(Locale.ROOT);
        return trimmed.length() <= 80 ? trimmed : trimmed.substring(0, 80);
    }

    private static String extractRole(org.springframework.security.core.Authentication authentication) {
        return authentication.getAuthorities().stream()
            .map(org.springframework.security.core.GrantedAuthority::getAuthority)
            .findFirst()
            .orElse("ROLE_UNKNOWN");
    }

    private static void writeJson(
        jakarta.servlet.http.HttpServletResponse response,
        int status,
        String body
    ) throws java.io.IOException {
        response.setStatus(status);
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setCharacterEncoding("UTF-8");
        response.getWriter().write(body);
    }
}
