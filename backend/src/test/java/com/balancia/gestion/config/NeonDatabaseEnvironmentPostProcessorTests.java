package com.balancia.gestion.config;

import org.junit.jupiter.api.Test;
import org.springframework.boot.SpringApplication;
import org.springframework.mock.env.MockEnvironment;

import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

class NeonDatabaseEnvironmentPostProcessorTests {

    @Test
    void mapsPooledUrlToDatasourceWithPrepareThresholdZeroAndUnpooledToFlyway() {
        MockEnvironment env = new MockEnvironment()
            .withProperty("balancia.env-local.enabled", "false")
            .withProperty(
                "DATABASE_URL",
                "postgresql://neondb_owner:Sec%23ret123@ep-misty-123-pooler.sa-east-1.aws.neon.tech/neondb?sslmode=require"
            )
            .withProperty(
                "DATABASE_URL_UNPOOLED",
                "postgresql://neondb_owner:Sec%23ret123@ep-misty-123.sa-east-1.aws.neon.tech/neondb?sslmode=require"
            );

        new NeonDatabaseEnvironmentPostProcessor().postProcessEnvironment(env, new SpringApplication());

        assertEquals(
            "jdbc:postgresql://ep-misty-123-pooler.sa-east-1.aws.neon.tech:5432/neondb?sslmode=require&prepareThreshold=0",
            env.getProperty("spring.datasource.url")
        );
        assertEquals("neondb_owner", env.getProperty("spring.datasource.username"));
        assertEquals("Sec#ret123", env.getProperty("spring.datasource.password"));
        assertEquals("0", env.getProperty("spring.datasource.hikari.minimum-idle"));

        assertEquals(
            "jdbc:postgresql://ep-misty-123.sa-east-1.aws.neon.tech:5432/neondb?sslmode=require",
            env.getProperty("spring.flyway.url")
        );
        assertEquals("neondb_owner", env.getProperty("spring.flyway.user"));
        assertEquals("Sec#ret123", env.getProperty("spring.flyway.password"));
        assertEquals("true", env.getProperty("spring.flyway.enabled"));
    }

    @Test
    void parsesQuotedDotEnvLinesSafely() {
        Map<String, String> parsed = NeonDatabaseEnvironmentPostProcessor.parseDotEnv(List.of(
            "# Neon generated variables",
            "DATABASE_URL='postgresql://u:p@ep-test-pooler.aws.neon.tech/neondb?sslmode=require'",
            "NEON_BRANCH=\"production\""
        ));

        assertTrue(parsed.containsKey("DATABASE_URL"));
        assertEquals("production", parsed.get("NEON_BRANCH"));
    }
}
