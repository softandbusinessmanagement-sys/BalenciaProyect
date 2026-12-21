-- Reglas adicionales del motor de validación mecánica.
-- Son controles de formato y razonabilidad: no determinan deducibilidad,
-- aceptación tributaria ni validez del comprobante ante SUNAT.

INSERT INTO validation_rule_versions
    (rule_code, version, title, description, source, effective_from, active)
VALUES
    ('DOCUMENT_IDENTITY_COMPLETE', 1, 'Identidad del comprobante',
     'Comprueba que la serie no esté vacía y que el número sea mayor que cero.',
     'Control mecánico de completitud; no valida el comprobante ante SUNAT.', DATE '2000-01-01', TRUE),
    ('ISSUE_DATE_NOT_FUTURE', 1, 'Fecha de emisión no futura',
     'Marca los comprobantes con fecha de emisión posterior a hoy.',
     'Control mecánico del estudio; requiere revisión profesional.', DATE '2000-01-01', TRUE),
    ('TAX_AMOUNT_BOUNDS', 1, 'Rango del impuesto',
     'Comprueba que el impuesto no sea negativo, no supere el total y no exceda el 50% de la base.',
     'Control de razonabilidad; no determina la tasa tributaria aplicable.', DATE '2000-01-01', TRUE);
