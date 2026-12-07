package com.balancia.gestion.config;

import com.balancia.gestion.model.UserAccount;
import com.balancia.gestion.repository.UserAccountRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.util.Locale;

@Component
@Order(10)
public class BootstrapAdminRunner implements ApplicationRunner {

    private final UserAccountRepository userAccountRepository;
    private final PasswordEncoder passwordEncoder;
    private final String username;
    private final String password;

    public BootstrapAdminRunner(
        UserAccountRepository userAccountRepository,
        PasswordEncoder passwordEncoder,
        @Value("${balancia.bootstrap-admin.username:}") String username,
        @Value("${balancia.bootstrap-admin.password:}") String password
    ) {
        this.userAccountRepository = userAccountRepository;
        this.passwordEncoder = passwordEncoder;
        this.username = username;
        this.password = password;
    }

    @Override
    public void run(ApplicationArguments args) {
        boolean hasUsername = !username.isBlank();
        boolean hasPassword = !password.isBlank();
        if (!hasUsername && !hasPassword) {
            return;
        }
        if (!hasUsername || !hasPassword) {
            throw new IllegalStateException(
                "Bootstrap admin requires both BALANCIA_BOOTSTRAP_ADMIN_USERNAME and BALANCIA_BOOTSTRAP_ADMIN_PASSWORD."
            );
        }
        if (password.length() < 14) {
            throw new IllegalStateException("Bootstrap admin password must contain at least 14 characters.");
        }

        String normalizedUsername = username.trim().toLowerCase(Locale.ROOT);
        UserAccount existing = userAccountRepository.findByUsernameIgnoreCase(normalizedUsername).orElse(null);
        if (existing != null) {
            if ("ADMIN".equals(existing.getRole()) && existing.isEnabled()) {
                return;
            }
            throw new IllegalStateException(
                "Bootstrap username already belongs to a non-administrator or disabled account."
            );
        }

        userAccountRepository.save(new UserAccount(
            normalizedUsername,
            passwordEncoder.encode(password),
            "ADMIN",
            true,
            null
        ));
    }
}
