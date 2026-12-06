CREATE TABLE accounting_import_batches (
    id BIGSERIAL PRIMARY KEY,
    company_ruc VARCHAR(11) NOT NULL REFERENCES empresas(ruc),
    period VARCHAR(7) NOT NULL,
    source_filename VARCHAR(255) NOT NULL,
    source_sha256 VARCHAR(64) NOT NULL,
    origin VARCHAR(30) NOT NULL,
    status VARCHAR(30) NOT NULL,
    processed_count INTEGER NOT NULL DEFAULT 0 CHECK (processed_count >= 0),
    inserted_count INTEGER NOT NULL DEFAULT 0 CHECK (inserted_count >= 0),
    skipped_count INTEGER NOT NULL DEFAULT 0 CHECK (skipped_count >= 0),
    rejected_count INTEGER NOT NULL DEFAULT 0 CHECK (rejected_count >= 0),
    error_summary VARCHAR(8000) NOT NULL DEFAULT '',
    submitted_by VARCHAR(120) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX ix_import_batches_company_period
    ON accounting_import_batches(company_ruc, period, created_at DESC);

CREATE TABLE accounting_vouchers (
    id BIGSERIAL PRIMARY KEY,
    company_ruc VARCHAR(11) NOT NULL REFERENCES empresas(ruc),
    period VARCHAR(7) NOT NULL,
    voucher_type VARCHAR(12) NOT NULL CHECK (voucher_type IN ('COMPRA', 'VENTA')),
    counterparty_ruc VARCHAR(20) NOT NULL,
    document_type VARCHAR(30) NOT NULL,
    series VARCHAR(40) NOT NULL,
    document_number VARCHAR(60) NOT NULL,
    issue_date DATE NOT NULL,
    currency VARCHAR(3) NOT NULL,
    subtotal NUMERIC(18, 2) NOT NULL,
    tax_amount NUMERIC(18, 2) NOT NULL,
    total_amount NUMERIC(18, 2) NOT NULL,
    origin_id VARCHAR(160),
    business_identity VARCHAR(400) NOT NULL UNIQUE,
    import_batch_id BIGINT NOT NULL REFERENCES accounting_import_batches(id),
    source_line_number INTEGER NOT NULL CHECK (source_line_number > 0),
    source_payload VARCHAR(8000) NOT NULL,
    normalization_version VARCHAR(20) NOT NULL,
    validation_status VARCHAR(20) NOT NULL,
    created_by VARCHAR(120) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_voucher_origin UNIQUE (company_ruc, origin_id)
);

CREATE INDEX ix_vouchers_company_period
    ON accounting_vouchers(company_ruc, period, created_at DESC);

CREATE TABLE validation_rule_versions (
    id BIGSERIAL PRIMARY KEY,
    rule_code VARCHAR(50) NOT NULL,
    version INTEGER NOT NULL CHECK (version > 0),
    title VARCHAR(160) NOT NULL,
    description VARCHAR(800) NOT NULL,
    source VARCHAR(500) NOT NULL,
    effective_from DATE NOT NULL,
    effective_until DATE,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT uk_validation_rule_version UNIQUE (rule_code, version),
    CHECK (effective_until IS NULL OR effective_until >= effective_from)
);

INSERT INTO validation_rule_versions
    (rule_code, version, title, description, source, effective_from, active)
VALUES
    ('COUNTERPARTY_RUC_FORMAT', 1, 'Formato del RUC de contraparte',
     'Comprueba que el identificador de contraparte contenga once dígitos.',
     'Control mecánico del estudio; no determina validez tributaria.', DATE '2000-01-01', TRUE),
    ('ISSUE_DATE_IN_PERIOD', 1, 'Fecha dentro del periodo',
     'Compara el mes de emisión con el periodo contable seleccionado.',
     'Control mecánico del estudio; no determina aceptación tributaria.', DATE '2000-01-01', TRUE),
    ('AMOUNTS_CONSISTENT', 1, 'Coherencia de importes',
     'Comprueba que los importes no sean negativos y que subtotal más impuesto sea igual al total.',
     'Control aritmético; requiere revisión profesional ante una observación.', DATE '2000-01-01', TRUE),
    ('CURRENCY_SUPPORTED', 1, 'Moneda identificada',
     'Comprueba que la moneda declarada sea PEN o USD.',
     'Control mecánico del formato manual habilitado.', DATE '2000-01-01', TRUE);

CREATE TABLE validation_runs (
    id BIGSERIAL PRIMARY KEY,
    company_ruc VARCHAR(11) NOT NULL REFERENCES empresas(ruc),
    period VARCHAR(7) NOT NULL,
    import_batch_id BIGINT REFERENCES accounting_import_batches(id),
    trigger_type VARCHAR(30) NOT NULL,
    rule_set_version VARCHAR(500) NOT NULL,
    executed_by VARCHAR(120) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE validation_findings (
    id BIGSERIAL PRIMARY KEY,
    validation_run_id BIGINT NOT NULL REFERENCES validation_runs(id),
    voucher_id BIGINT NOT NULL REFERENCES accounting_vouchers(id),
    rule_code VARCHAR(50) NOT NULL,
    rule_version INTEGER NOT NULL,
    severity VARCHAR(15) NOT NULL CHECK (severity IN ('OBSERVATION', 'ERROR')),
    field_name VARCHAR(80) NOT NULL,
    actual_value VARCHAR(300) NOT NULL,
    reference_value VARCHAR(300) NOT NULL,
    message VARCHAR(800) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_finding_rule_version
        FOREIGN KEY (rule_code, rule_version)
        REFERENCES validation_rule_versions(rule_code, version)
);

CREATE INDEX ix_findings_voucher_created
    ON validation_findings(voucher_id, created_at);

CREATE TABLE voucher_resolutions (
    id BIGSERIAL PRIMARY KEY,
    finding_id BIGINT NOT NULL REFERENCES validation_findings(id),
    voucher_id BIGINT NOT NULL REFERENCES accounting_vouchers(id),
    decision VARCHAR(20) NOT NULL CHECK (decision IN ('CORREGIDO', 'JUSTIFICADO', 'EXCLUIDO')),
    reason VARCHAR(1000) NOT NULL,
    evidence_reference VARCHAR(500),
    resolved_by VARCHAR(120) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE tax_declarations (
    id BIGSERIAL PRIMARY KEY,
    company_ruc VARCHAR(11) NOT NULL REFERENCES empresas(ruc),
    period VARCHAR(7) NOT NULL,
    declaration_type VARCHAR(40) NOT NULL,
    status VARCHAR(30) NOT NULL CHECK (status IN (
        'BORRADOR', 'EN_REVISION', 'PENDIENTE_APROBACION', 'OBSERVADA',
        'APROBADA', 'PRESENTADA', 'RECHAZADA', 'RECTIFICADA'
    )),
    prepared_by VARCHAR(120) NOT NULL,
    current_version INTEGER NOT NULL DEFAULT 0 CHECK (current_version >= 0),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX ix_declarations_company_period
    ON tax_declarations(company_ruc, period, created_at DESC);

CREATE TABLE declaration_versions (
    id BIGSERIAL PRIMARY KEY,
    declaration_id BIGINT NOT NULL REFERENCES tax_declarations(id),
    version_number INTEGER NOT NULL CHECK (version_number > 0),
    payload_json VARCHAR(100000) NOT NULL,
    content_sha256 VARCHAR(64) NOT NULL,
    created_by VARCHAR(120) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_declaration_version_number UNIQUE (declaration_id, version_number)
);

CREATE TABLE declaration_approvals (
    id BIGSERIAL PRIMARY KEY,
    declaration_id BIGINT NOT NULL REFERENCES tax_declarations(id),
    version_id BIGINT NOT NULL REFERENCES declaration_versions(id),
    decision VARCHAR(20) NOT NULL CHECK (decision IN ('APROBAR', 'DEVOLVER')),
    comment VARCHAR(1000) NOT NULL,
    approved_by VARCHAR(120) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE declaration_filings (
    id BIGSERIAL PRIMARY KEY,
    declaration_id BIGINT NOT NULL REFERENCES tax_declarations(id),
    version_id BIGINT NOT NULL REFERENCES declaration_versions(id),
    official_reference VARCHAR(160) NOT NULL,
    filing_result VARCHAR(20) NOT NULL CHECK (filing_result IN ('PRESENTADA', 'RECHAZADA')),
    presented_at DATE NOT NULL,
    evidence_reference VARCHAR(500) NOT NULL,
    recorded_by VARCHAR(120) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE audit_events (
    id BIGSERIAL PRIMARY KEY,
    actor VARCHAR(120) NOT NULL,
    company_ruc VARCHAR(11) REFERENCES empresas(ruc),
    entity_type VARCHAR(50) NOT NULL,
    entity_id VARCHAR(80) NOT NULL,
    operation VARCHAR(60) NOT NULL,
    before_values VARCHAR(4000),
    after_values VARCHAR(4000),
    occurred_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX ix_audit_company_time
    ON audit_events(company_ruc, occurred_at DESC);

CREATE INDEX ix_audit_time
    ON audit_events(occurred_at DESC);
