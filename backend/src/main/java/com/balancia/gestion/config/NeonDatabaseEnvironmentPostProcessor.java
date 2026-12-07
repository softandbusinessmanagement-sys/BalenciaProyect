package com.balancia.gestion.config;

import org.springframework.boot.EnvironmentPostProcessor;
import org.springframework.boot.SpringApplication;
import org.springframework.core.Ordered;
import org.springframework.core.env.ConfigurableEnvironment;
import org.springframework.core.env.MapPropertySource;
import org.springframework.util.ClassUtils;

import java.io.IOException;
import java.net.URI;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Maps Neon PostgreSQL connection strings ({@code DATABASE_URL} pooled and
 * {@code DATABASE_URL_UNPOOLED} direct) to Spring DataSource, HikariCP scale-to-zero
 * settings, and Flyway direct migration settings following Neon Postgres best practices.
 */
public class NeonDatabaseEnvironmentPostProcessor implements EnvironmentPostProcessor, Ordered {

    static final String PROPERTY_SOURCE_NAME = "neonDatabaseProperties";

    @Override
    public void postProcessEnvironment(ConfigurableEnvironment environment, SpringApplication application) {
        Map<String, String> dotEnvValues = shouldLoadLocalEnvFile(environment)
            ? loadEnvLocalFiles(List.of(Path.of(".env.local"), Path.of("../.env.local")))
            : Map.of();

        String databaseUrl = firstNonBlank(
            environment.getProperty("DATABASE_URL"),
            dotEnvValues.get("DATABASE_URL")
        );
        if (databaseUrl == null) {
            return;
        }

        String unpooledUrl = firstNonBlank(
            environment.getProperty("DATABASE_URL_UNPOOLED"),
            dotEnvValues.get("DATABASE_URL_UNPOOLED"),
            databaseUrl
        );

        ParsedPostgresUrl appConn = parsePostgresUrl(databaseUrl, true);
        ParsedPostgresUrl migrationConn = parsePostgresUrl(unpooledUrl, false);

        Map<String, Object> props = new LinkedHashMap<>();
        props.put("spring.datasource.url", appConn.jdbcUrl());
        props.put("spring.datasource.username", appConn.username());
        props.put("spring.datasource.password", appConn.password());
        props.put("spring.datasource.driver-class-name", "org.postgresql.Driver");
        props.put("spring.jpa.hibernate.ddl-auto", "validate");
        props.put("spring.jpa.defer-datasource-initialization", "false");
        props.put("spring.sql.init.mode", "never");

        // Neon scale-to-zero friendly HikariCP pool settings (allows compute suspend when idle)
        props.put("spring.datasource.hikari.minimum-idle", "0");
        props.put("spring.datasource.hikari.maximum-pool-size", "5");
        props.put("spring.datasource.hikari.idle-timeout", "120000");
        props.put("spring.datasource.hikari.max-lifetime", "240000");
        props.put("spring.datasource.hikari.connection-timeout", "20000");

        // Flyway runs over DATABASE_URL_UNPOOLED (direct) so session-level advisory locks succeed
        props.put("spring.flyway.enabled", "true");
        props.put("spring.flyway.url", migrationConn.jdbcUrl());
        props.put("spring.flyway.user", migrationConn.username());
        props.put("spring.flyway.password", migrationConn.password());

        // Forward optional non-DB variables from .env.local if not already set in OS environment
        forwardIfMissing(environment, dotEnvValues, props, "BALANCIA_DEMO_MODE", "balancia.demo.enabled");
        forwardIfMissing(environment, dotEnvValues, props, "BALANCIA_DEMO_PASSWORD", "balancia.demo.password");
        forwardIfMissing(environment, dotEnvValues, props, "GEMINI_API_KEY", "balancia.gemini.api-key");
        forwardIfMissing(environment, dotEnvValues, props, "GEMINI_MODEL", "balancia.gemini.model");

        environment.getPropertySources().addFirst(new MapPropertySource(PROPERTY_SOURCE_NAME, props));
    }

    @Override
    public int getOrder() {
        return Ordered.HIGHEST_PRECEDENCE + 20;
    }

    static ParsedPostgresUrl parsePostgresUrl(String rawUrl, boolean disableServerPreparedOnPooler) {
        String trimmed = stripWrappingQuotes(rawUrl.trim());
        if (trimmed.startsWith("jdbc:postgresql://")) {
            return new ParsedPostgresUrl(trimmed, "", "");
        }
        String normalizedScheme;
        if (trimmed.startsWith("postgresql://")) {
            normalizedScheme = "http://" + trimmed.substring("postgresql://".length());
        } else if (trimmed.startsWith("postgres://")) {
            normalizedScheme = "http://" + trimmed.substring("postgres://".length());
        } else {
            throw new IllegalArgumentException("Unsupported DATABASE_URL scheme; expected postgresql:// or postgres://.");
        }

        URI uri = URI.create(normalizedScheme);
        String host = uri.getHost();
        if (host == null || host.isBlank()) {
            throw new IllegalArgumentException("DATABASE_URL is missing database host.");
        }
        int port = uri.getPort() > 0 ? uri.getPort() : 5432;
        String path = uri.getRawPath() == null || uri.getRawPath().isEmpty() ? "/neondb" : uri.getRawPath();

        String username = "";
        String password = "";
        String rawUserInfo = uri.getRawUserInfo();
        if (rawUserInfo != null && !rawUserInfo.isEmpty()) {
            int colon = rawUserInfo.indexOf(':');
            if (colon >= 0) {
                username = urlDecode(rawUserInfo.substring(0, colon));
                password = urlDecode(rawUserInfo.substring(colon + 1));
            } else {
                username = urlDecode(rawUserInfo);
            }
        }

        String rawQuery = uri.getRawQuery();
        StringBuilder query = new StringBuilder();
        if (rawQuery != null && !rawQuery.isBlank()) {
            query.append(rawQuery);
        }
        if (query.indexOf("sslmode=") < 0 && host.endsWith(".neon.tech")) {
            if (!query.isEmpty()) {
                query.append('&');
            }
            query.append("sslmode=require");
        }
        if (disableServerPreparedOnPooler && host.contains("-pooler") && query.indexOf("prepareThreshold=") < 0) {
            if (!query.isEmpty()) {
                query.append('&');
            }
            query.append("prepareThreshold=0");
        }

        String jdbcUrl = "jdbc:postgresql://" + host + ":" + port + path
            + (query.isEmpty() ? "" : "?" + query);
        return new ParsedPostgresUrl(jdbcUrl, username, password);
    }

    static Map<String, String> loadEnvLocalFiles(List<Path> candidates) {
        for (Path candidate : candidates) {
            if (Files.isRegularFile(candidate)) {
                try {
                    return parseDotEnv(Files.readAllLines(candidate, StandardCharsets.UTF_8));
                } catch (IOException ignored) {
                    // Ignore unreadable local env file and continue fallback chain.
                }
            }
        }
        return Map.of();
    }

    static Map<String, String> parseDotEnv(List<String> lines) {
        Map<String, String> values = new LinkedHashMap<>();
        for (String rawLine : lines) {
            String line = rawLine.trim();
            if (line.isEmpty() || line.startsWith("#")) {
                continue;
            }
            if (line.startsWith("export ")) {
                line = line.substring("export ".length()).trim();
            }
            int eq = line.indexOf('=');
            if (eq <= 0) {
                continue;
            }
            String key = line.substring(0, eq).trim();
            String value = stripWrappingQuotes(line.substring(eq + 1).trim());
            if (!key.isEmpty() && !value.isEmpty()) {
                values.put(key, value);
            }
        }
        return values;
    }

    private static boolean shouldLoadLocalEnvFile(ConfigurableEnvironment environment) {
        String explicitToggle = environment.getProperty("balancia.env-local.enabled");
        if (explicitToggle != null) {
            return Boolean.parseBoolean(explicitToggle);
        }
        boolean isTestClasspath = ClassUtils.isPresent(
            "org.springframework.boot.test.context.SpringBootTest",
            NeonDatabaseEnvironmentPostProcessor.class.getClassLoader()
        );
        return !isTestClasspath;
    }

    private static void forwardIfMissing(
        ConfigurableEnvironment env,
        Map<String, String> dotEnv,
        Map<String, Object> target,
        String envKey,
        String springKey
    ) {
        if (firstNonBlank(env.getProperty(envKey)) == null && dotEnv.containsKey(envKey)) {
            target.put(springKey, dotEnv.get(envKey));
        }
    }

    private static String firstNonBlank(String... candidates) {
        for (String candidate : candidates) {
            if (candidate != null && !candidate.isBlank()) {
                return candidate.trim();
            }
        }
        return null;
    }

    private static String stripWrappingQuotes(String value) {
        if (value.length() >= 2
            && ((value.startsWith("\"") && value.endsWith("\""))
                || (value.startsWith("'") && value.endsWith("'")))) {
            return value.substring(1, value.length() - 1);
        }
        return value;
    }

    private static String urlDecode(String encoded) {
        return URLDecoder.decode(encoded, StandardCharsets.UTF_8);
    }

    record ParsedPostgresUrl(String jdbcUrl, String username, String password) {
    }
}
