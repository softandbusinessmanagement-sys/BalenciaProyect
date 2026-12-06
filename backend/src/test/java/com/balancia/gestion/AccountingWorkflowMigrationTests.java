package com.balancia.gestion;

import org.springframework.core.io.ClassPathResource;
import org.h2.jdbcx.JdbcDataSource;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.init.ResourceDatabasePopulator;

import static org.junit.jupiter.api.Assertions.assertEquals;

class AccountingWorkflowMigrationTests {

    @Test
    void additiveWorkflowMigrationSqlRunsAgainstPostgresModeAndRetainsV1Companies() {
        JdbcDataSource dataSource = new JdbcDataSource();
        dataSource.setURL("jdbc:h2:mem:accounting-migration;MODE=PostgreSQL;DB_CLOSE_DELAY=-1");
        dataSource.setUser("sa");
        dataSource.setPassword("");

        new ResourceDatabasePopulator(
            new ClassPathResource("db/migration/V1__create_empresas.sql"),
            new ClassPathResource("db/migration/V3__accounting_workflows.sql")
        ).execute(dataSource);

        JdbcTemplate jdbc = new JdbcTemplate(dataSource);
        assertEquals(3L, jdbc.queryForObject("SELECT COUNT(*) FROM empresas", Long.class));
        assertEquals(4L, jdbc.queryForObject("SELECT COUNT(*) FROM validation_rule_versions", Long.class));
        assertEquals(0L, jdbc.queryForObject(
            "SELECT COUNT(*) FROM accounting_vouchers", Long.class
        ));
    }
}
