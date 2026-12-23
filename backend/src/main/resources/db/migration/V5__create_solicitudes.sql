CREATE TABLE solicitudes (
    id BIGSERIAL PRIMARY KEY,
    company_ruc VARCHAR(11) NOT NULL REFERENCES empresas(ruc),
    subject VARCHAR(160) NOT NULL,
    message VARCHAR(4000) NOT NULL,
    status VARCHAR(24) NOT NULL,
    created_by VARCHAR(120) NOT NULL,
    response VARCHAR(4000),
    responded_by VARCHAR(120),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX ix_solicitudes_company_created
    ON solicitudes(company_ruc, created_at DESC);
