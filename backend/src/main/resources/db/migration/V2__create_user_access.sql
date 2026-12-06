CREATE TABLE usuarios (
    id BIGSERIAL PRIMARY KEY,
    username VARCHAR(120) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL,
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    client_company_ruc VARCHAR(11),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ck_usuarios_role CHECK (role IN ('ADMIN', 'OPERATOR', 'CLIENT')),
    CONSTRAINT ck_usuarios_client_company CHECK (
        (role = 'CLIENT' AND client_company_ruc IS NOT NULL)
        OR (role <> 'CLIENT' AND client_company_ruc IS NULL)
    ),
    CONSTRAINT fk_usuarios_client_company
        FOREIGN KEY (client_company_ruc) REFERENCES empresas (ruc)
);

CREATE UNIQUE INDEX uq_usuarios_username_ci ON usuarios (LOWER(username));

CREATE TABLE usuarios_empresas (
    id BIGSERIAL PRIMARY KEY,
    usuario_id BIGINT NOT NULL,
    empresa_ruc VARCHAR(11) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_usuarios_empresas_usuario_empresa UNIQUE (usuario_id, empresa_ruc),
    CONSTRAINT fk_usuarios_empresas_usuario
        FOREIGN KEY (usuario_id) REFERENCES usuarios (id) ON DELETE CASCADE,
    CONSTRAINT fk_usuarios_empresas_empresa
        FOREIGN KEY (empresa_ruc) REFERENCES empresas (ruc) ON DELETE CASCADE
);

CREATE INDEX ix_usuarios_empresas_empresa ON usuarios_empresas (empresa_ruc);
