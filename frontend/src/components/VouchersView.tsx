import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  History,
  RefreshCw,
  ShieldAlert,
  Upload,
} from 'lucide-react'
import {
  getImportHistory,
  importCsv,
  rerunVoucherValidation,
  resolveVoucherFinding,
} from '../api'
import type {
  Company,
  ImportHistoryItem,
  UserRole,
  Voucher,
} from '../api'
import { formatCurrency, formatDateTime } from '../lib/format'
import { matchesQuery } from '../lib/search'

type Props = {
  companies: Company[]
  vouchers: Voucher[]
  userRole: UserRole
  voucherTypeFilter?: 'COMPRA' | 'VENTA'
  globalQuery?: string
  onRefresh: () => void
}

export function VouchersView({ companies, vouchers, userRole, voucherTypeFilter, globalQuery, onRefresh }: Props) {
  const [companyFilter, setCompanyFilter] = useState('')
  const [periodFilter, setPeriodFilter] = useState('')
  const [textFilter, setTextFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [sortOrder, setSortOrder] = useState<'recientes' | 'importe' | 'emision'>('recientes')
  const [selectedCompanyForImport, setSelectedCompanyForImport] = useState(companies[0]?.ruc ?? '')
  const [importFile, setImportFile] = useState<File | null>(null)
  const [importBusy, setImportBusy] = useState(false)
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)
  const [showBatches, setShowBatches] = useState(false)
  const [batches, setBatches] = useState<ImportHistoryItem[]>([])
  const [selectedVoucherId, setSelectedVoucherId] = useState<number | null>(vouchers[0]?.id ?? null)

  const [selectedFindingId, setSelectedFindingId] = useState<number | null>(null)
  const [decision, setDecision] = useState<'JUSTIFICADO' | 'CORREGIDO' | 'EXCLUIDO'>('JUSTIFICADO')
  const [reason, setReason] = useState('')
  const [evidence, setEvidence] = useState('')
  const [actionBusy, setActionBusy] = useState(false)

  const effectiveImportRuc = selectedCompanyForImport || companies[0]?.ruc || ''

  const companyNames = useMemo(
    () => new Map(companies.map((c) => [c.ruc, c.name])),
    [companies],
  )

  const validationStatuses = useMemo(
    () => [...new Set(vouchers.map((voucher) => voucher.validationStatus))].sort(),
    [vouchers],
  )

  const combinedQuery = `${globalQuery ?? ''} ${textFilter}`.trim()
  const hasLocalFilters = Boolean(companyFilter || periodFilter || textFilter || statusFilter)

  const filteredVouchers = useMemo(() => {
    const filtered = vouchers.filter((v) => {
      if (voucherTypeFilter && v.voucherType !== voucherTypeFilter) return false
      if (companyFilter && v.companyRuc !== companyFilter) return false
      if (periodFilter && !v.period.includes(periodFilter.trim())) return false
      if (statusFilter && v.validationStatus !== statusFilter) return false
      const haystack = [
        v.voucherType,
        v.documentType,
        v.series,
        `${v.series}-${v.documentNumber}`,
        v.documentNumber,
        v.counterpartyRuc,
        v.period,
        v.validationStatus,
        v.issueDate,
        String(v.total),
        companyNames.get(v.companyRuc) ?? '',
        v.source.originId ?? '',
        v.source.filename,
      ].join(' ')
      return matchesQuery(haystack, combinedQuery)
    })
    if (sortOrder === 'importe') return [...filtered].sort((a, b) => b.total - a.total)
    if (sortOrder === 'emision') return [...filtered].sort((a, b) => b.issueDate.localeCompare(a.issueDate))
    return filtered
  }, [vouchers, voucherTypeFilter, companyFilter, periodFilter, statusFilter, combinedQuery, sortOrder, companyNames])

  function clearLocalFilters() {
    setCompanyFilter('')
    setPeriodFilter('')
    setTextFilter('')
    setStatusFilter('')
  }

  const selectedVoucher = useMemo(
    () => filteredVouchers.find((v) => v.id === selectedVoucherId) ?? filteredVouchers[0] ?? null,
    [filteredVouchers, selectedVoucherId],
  )

  const effectiveFindingId = useMemo(() => {
    if (!selectedVoucher || selectedVoucher.findings.length === 0) return null
    if (selectedFindingId && selectedVoucher.findings.some((f) => f.id === selectedFindingId)) {
      return selectedFindingId
    }
    const unresolved = selectedVoucher.findings.find((f) => f.resolutions.length === 0)
    return unresolved?.id ?? selectedVoucher.findings[0].id
  }, [selectedVoucher, selectedFindingId])

  const batchesQueryKey = showBatches ? `${companyFilter}:${vouchers.length}` : null
  const [loadedBatchesKey, setLoadedBatchesKey] = useState<string | null>(null)
  const batchesLoading = batchesQueryKey !== null && loadedBatchesKey !== batchesQueryKey

  useEffect(() => {
    if (!batchesQueryKey) return
    let active = true
    getImportHistory(companyFilter || undefined, undefined)
      .then((items) => {
        if (active) setBatches(items)
      })
      .catch(() => {
        if (active) setBatches([])
      })
      .finally(() => {
        if (active) setLoadedBatchesKey(batchesQueryKey)
      })
    return () => {
      active = false
    }
  }, [batchesQueryKey, companyFilter])

  function downloadSampleCsv() {
    const targetRuc = effectiveImportRuc || '20123456789'
    const stamp = Date.now().toString().slice(-5)
    const sample = [
      'operation_type,period,counterparty_ruc,document_type,series,document_number,issue_date,currency,subtotal,tax,total,origin_id',
      `VENTA,2026-12,20543219876,FACTURA,E001,9${stamp},2026-12-06,PEN,2500.00,450.00,2950.00,demo-vta-${stamp}`,
      `COMPRA,2026-12,20100113610,FACTURA,F004,7${stamp},2026-12-06,PEN,900.00,162.00,1080.00,demo-cmp-${stamp}`,
      `COMPRA,2026-12,20601122334,FACTURA,F002,8${stamp},2026-11-29,PEN,400.00,72.00,472.00,demo-ext-${stamp}`,
    ].join('\n') + '\n'

    const blob = new Blob([sample], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `lote-demo-${targetRuc}-2026-12.csv`
    anchor.click()
    URL.revokeObjectURL(url)
  }

  async function handleImportSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!effectiveImportRuc || !importFile) {
      setFeedback({ kind: 'error', text: 'Selecciona una empresa y un archivo CSV UTF-8.' })
      return
    }
    setImportBusy(true)
    setFeedback(null)
    try {
      const result = await importCsv(effectiveImportRuc, importFile)
      const detail = result.errors.length ? ` Detalle: ${result.errors[0]}` : ''
      setFeedback({
        kind: 'ok',
        text: `Lote #${result.id} (${result.status}): ${result.inserted} insertados, ${result.skipped} duplicados omitidos y ${result.rejected} rechazados.${detail}`,
      })
      setImportFile(null)
      if (result.vouchers[0]) {
        setSelectedVoucherId(result.vouchers[0].id)
      }
      onRefresh()
    } catch (error) {
      setFeedback({
        kind: 'error',
        text: error instanceof Error ? error.message : 'No se pudo importar el lote CSV.',
      })
    } finally {
      setImportBusy(false)
    }
  }

  async function handleRerunValidation() {
    if (!selectedVoucher) return
    setActionBusy(true)
    setFeedback(null)
    try {
      await rerunVoucherValidation(selectedVoucher.id)
      setFeedback({
        kind: 'ok',
        text: `Validación reejecutada para ${selectedVoucher.documentType} ${selectedVoucher.series}-${selectedVoucher.documentNumber}. Se conservó el historial previo.`,
      })
      onRefresh()
    } catch (error) {
      setFeedback({
        kind: 'error',
        text: error instanceof Error ? error.message : 'No se pudo reejecutar la validación.',
      })
    } finally {
      setActionBusy(false)
    }
  }

  async function handleResolveSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selectedVoucher || !effectiveFindingId || !reason.trim()) return
    setActionBusy(true)
    setFeedback(null)
    try {
      await resolveVoucherFinding(selectedVoucher.id, {
        findingId: effectiveFindingId,
        decision,
        reason: reason.trim(),
        evidenceReference: evidence.trim() || undefined,
      })
      setReason('')
      setEvidence('')
      setFeedback({
        kind: 'ok',
        text: `Decisión ${decision} registrada con trazabilidad y sustento profesional.`,
      })
      onRefresh()
    } catch (error) {
      setFeedback({
        kind: 'error',
        text: error instanceof Error ? error.message : 'No se pudo registrar la resolución.',
      })
    } finally {
      setActionBusy(false)
    }
  }

  return (
    <div className="stack-gap">
      <section className="panel">
        <div className="panel-header wrap-header">
          <div>
            <h2>
              {voucherTypeFilter === 'COMPRA' ? 'Compras' : voucherTypeFilter === 'VENTA' ? 'Ventas' : 'Comprobantes'}
              {' · Registro e importación'}
            </h2>
            <p>Control de duplicados por origen e identidad de negocio, con huella SHA-256 por lote</p>
          </div>
          <div className="toolbar-actions">
            <button type="button" className="secondary-button" onClick={downloadSampleCsv}>
              <Download size={15} /> Descargar CSV de prueba
            </button>
            <button
              type="button"
              className="secondary-button"
              onClick={() => setShowBatches((prev) => !prev)}
            >
              <History size={15} /> {showBatches ? 'Ocultar lotes' : 'Historial de lotes'}
            </button>
          </div>
        </div>

        {userRole === 'OPERATOR' ? (
          <form className="import-form" onSubmit={(e) => void handleImportSubmit(e)}>
            <label>
              Empresa destino
              <select
                value={effectiveImportRuc}
                onChange={(e) => setSelectedCompanyForImport(e.target.value)}
                required
              >
                {companies.map((c) => (
                  <option key={c.ruc} value={c.ruc}>{c.name} ({c.ruc})</option>
                ))}
              </select>
            </label>
            <label>
              Archivo CSV (UTF-8, máx. 2 MiB)
              <input
                type="file"
                accept=".csv,text/csv"
                onChange={(e) => setImportFile(e.target.files?.[0] ?? null)}
              />
            </label>
            <button className="primary-button" type="submit" disabled={importBusy || !companies.length}>
              <Upload size={16} /> {importBusy ? 'Procesando lote…' : 'Importar lote CSV'}
            </button>
          </form>
        ) : (
          <div className="subtle-banner">
            Vista de supervisión administrativa: la carga operativa de lotes y el registro de resoluciones corresponden al rol <strong>OPERATOR</strong> asignado a cada empresa.
          </div>
        )}

        {feedback && (
          <div className={`inline-alert ${feedback.kind === 'error' ? 'is-error' : 'is-ok'}`} role="status">
            {feedback.text}
          </div>
        )}

        {showBatches && (
          <div className="subpanel">
            <h3>Historial de sincronizaciones e importaciones</h3>
            {batchesLoading ? (
              <p className="muted-copy">Consultando lotes importados…</p>
            ) : batches.length === 0 ? (
              <p className="muted-copy">Aún no se registran lotes importados para este filtro.</p>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Lote</th>
                      <th>Empresa / Período</th>
                      <th>Archivo y SHA-256</th>
                      <th>Resultado</th>
                      <th>Operador / Fecha</th>
                    </tr>
                  </thead>
                  <tbody>
                    {batches.map((b) => (
                      <tr key={b.id}>
                        <td><strong>#{b.id}</strong><span className="cell-subtitle">{b.origin}</span></td>
                        <td>{b.companyRuc}<span className="cell-subtitle">{b.period}</span></td>
                        <td>
                          <strong>{b.filename}</strong>
                          <span className="cell-subtitle mono-text" title={b.sourceSha256}>
                            SHA-256: {b.sourceSha256.slice(0, 18)}…
                          </span>
                        </td>
                        <td>
                          <span className={`status ${b.rejected > 0 ? 'pending' : 'ok'}`}>{b.status}</span>
                          <span className="cell-subtitle">
                            +{b.inserted} nuevos · {b.skipped} omitidos · {b.rejected} rechazados
                          </span>
                        </td>
                        <td>
                          {b.submittedBy}
                          <span className="cell-subtitle">{formatDateTime(b.createdAt)}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </section>

      <div className="split-workspace">
        <section className="panel">
          <div className="panel-header wrap-header">
            <div>
              <h2>Comprobantes registrados ({filteredVouchers.length}{filteredVouchers.length !== vouchers.length ? ` de ${vouchers.length}` : ''})</h2>
              <p>Selecciona un comprobante para inspeccionar su trazabilidad y observaciones</p>
            </div>
            <div className="filter-bar">
              <input
                aria-label="Buscar comprobante"
                placeholder="Documento, serie, RUC, empresa…"
                value={textFilter}
                onChange={(e) => setTextFilter(e.target.value)}
              />
              <select
                aria-label="Filtrar por empresa"
                value={companyFilter}
                onChange={(e) => setCompanyFilter(e.target.value)}
              >
                <option value="">Todas las empresas</option>
                {companies.map((c) => (
                  <option key={c.ruc} value={c.ruc}>{c.name}</option>
                ))}
              </select>
              <input
                aria-label="Filtrar por período"
                placeholder="Período (ej. 2026-12)"
                value={periodFilter}
                onChange={(e) => setPeriodFilter(e.target.value)}
              />
              <select
                aria-label="Filtrar por estado de validación"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="">Todos los estados</option>
                {validationStatuses.map((status) => (
                  <option key={status} value={status}>{status}</option>
                ))}
              </select>
              <select
                aria-label="Ordenar comprobantes"
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value as 'recientes' | 'importe' | 'emision')}
              >
                <option value="recientes">Más recientes</option>
                <option value="importe">Mayor importe</option>
                <option value="emision">Fecha de emisión</option>
              </select>
              {hasLocalFilters && (
                <button type="button" className="link-action" onClick={clearLocalFilters}>
                  Limpiar filtros
                </button>
              )}
            </div>
          </div>

          {filteredVouchers.length === 0 ? (
            <div className="empty-state">
              No hay comprobantes para los criterios seleccionados.
              {combinedQuery || hasLocalFilters ? (
                <button type="button" className="link-action" onClick={() => { clearLocalFilters(); }}>
                  Limpiar filtros
                </button>
              ) : null}
            </div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Comprobante</th>
                    <th>Empresa / Período</th>
                    <th>Importe</th>
                    <th>Validación</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredVouchers.map((voucher) => {
                    const unresolvedCount = voucher.findings.filter((f) => f.resolutions.length === 0).length
                    const isSelected = selectedVoucher?.id === voucher.id
                    return (
                      <tr
                        key={voucher.id}
                        className={`clickable-row ${isSelected ? 'selected-row' : ''}`}
                        tabIndex={0}
                        aria-selected={isSelected}
                        onClick={() => setSelectedVoucherId(voucher.id)}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault()
                            setSelectedVoucherId(voucher.id)
                          }
                        }}
                      >
                        <td>
                          <strong>{voucher.voucherType} · {voucher.documentType} {voucher.series}-{voucher.documentNumber}</strong>
                          <span className="cell-subtitle">Contraparte RUC {voucher.counterpartyRuc} · Emisión {voucher.issueDate}</span>
                        </td>
                        <td>
                          {companyNames.get(voucher.companyRuc) || voucher.companyRuc}
                          <span className="cell-subtitle">{voucher.companyRuc} · {voucher.period}</span>
                        </td>
                        <td className="num-col">
                          <strong>
                            {formatCurrency(voucher.total, voucher.currency)}
                          </strong>
                          <span className="cell-subtitle">
                            Base {voucher.subtotal.toFixed(2)} + IGV {voucher.tax.toFixed(2)}
                          </span>
                        </td>
                        <td>
                          <span className={`status ${
                            voucher.validationStatus === 'CON_ERROR'
                              ? 'danger'
                              : voucher.validationStatus === 'OBSERVADO'
                                ? 'pending'
                                : 'ok'
                          }`}>
                            {voucher.validationStatus}
                          </span>
                          {voucher.findings.length > 0 && (
                            <span className="cell-subtitle">
                              {unresolvedCount === 0
                                ? `${voucher.findings.length} hallazgo(s) con decisión`
                                : `${unresolvedCount} pendiente(s) de revisión`}
                            </span>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <aside className="panel inspector-panel">
          {!selectedVoucher ? (
            <div className="empty-state">Selecciona un comprobante para ver su trazabilidad completa.</div>
          ) : (
            <div className="inspector-body">
              <div className="inspector-header">
                <div>
                  <span className="badge-tag">{selectedVoucher.voucherType}</span>
                  <h2>{selectedVoucher.documentType} {selectedVoucher.series}-{selectedVoucher.documentNumber}</h2>
                  <p>{selectedVoucher.validationMeaning}</p>
                </div>
                {userRole === 'OPERATOR' && (
                  <button
                    type="button"
                    className="secondary-button"
                    disabled={actionBusy}
                    onClick={() => void handleRerunValidation()}
                  >
                    <RefreshCw size={14} /> Revalidar
                  </button>
                )}
              </div>

              <div className="trace-box">
                <h3><FileSpreadsheet size={15} /> Trazabilidad de origen (RN-012 / RNF-012)</h3>
                <dl className="meta-grid">
                  <div><dt>Fuente</dt><dd>{selectedVoucher.source.origin}</dd></div>
                  <div><dt>Archivo y línea</dt><dd>{selectedVoucher.source.filename} (fila {selectedVoucher.source.lineNumber})</dd></div>
                  <div><dt>ID de origen</dt><dd className="mono-text">{selectedVoucher.source.originId || '—'}</dd></div>
                  <div><dt>Importado por</dt><dd>{selectedVoucher.source.importedBy} · {formatDateTime(selectedVoucher.source.importedAt)}</dd></div>
                  <div className="full-span">
                    <dt>Huella SHA-256 del archivo</dt>
                    <dd className="mono-text break-all">{selectedVoucher.source.sourceSha256}</dd>
                  </div>
                  <div className="full-span">
                    <dt>Registro crudo conservado</dt>
                    <dd className="code-snippet">{selectedVoucher.source.originalPayload}</dd>
                  </div>
                </dl>
              </div>

              <div className="trace-box">
                <h3>
                  {selectedVoucher.findings.length ? <ShieldAlert size={15} /> : <CheckCircle2 size={15} />}
                  {' '}Hallazgos de reglas versionadas ({selectedVoucher.findings.length})
                </h3>
                {selectedVoucher.findings.length === 0 ? (
                  <p className="muted-copy">
                    Las reglas vigentes del período no reportaron discrepancias mecánicas en este comprobante.
                  </p>
                ) : (
                  <div className="finding-list">
                    {selectedVoucher.findings.map((finding) => (
                      <div key={finding.id} className="finding-card">
                        <div className="finding-top">
                          <span className={`status ${finding.severity === 'ERROR' ? 'danger' : 'pending'}`}>
                            {finding.severity}
                          </span>
                          <span className="mono-text">{finding.ruleCode} · v{finding.ruleVersion}</span>
                        </div>
                        <p className="finding-msg">{finding.message}</p>
                        <div className="finding-values">
                          <span>Campo: <strong>{finding.field}</strong></span>
                          <span>Valor: <code>{finding.actualValue}</code></span>
                          <span>Esperado: <code>{finding.referenceValue}</code></span>
                        </div>

                        {finding.resolutions.length > 0 && (
                          <div className="resolution-list">
                            {finding.resolutions.map((res) => (
                              <div key={res.id} className="resolution-item">
                                <strong>Decisión humana: {res.decision}</strong>
                                <p>{res.reason}</p>
                                <small>
                                  Por {res.resolvedBy} · {formatDateTime(res.createdAt)}
                                  {res.evidenceReference ? ` · Evidencia: ${res.evidenceReference}` : ''}
                                </small>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {userRole === 'OPERATOR' && selectedVoucher.findings.length > 0 && (
                <form className="compact-form" onSubmit={(e) => void handleResolveSubmit(e)}>
                  <h3>Registrar decisión del contador (RN-017)</h3>
                  <label>
                    Observación a resolver
                    <select
                      value={effectiveFindingId ?? ''}
                      onChange={(e) => setSelectedFindingId(Number(e.target.value))}
                      required
                    >
                      {selectedVoucher.findings.map((f) => (
                        <option key={f.id} value={f.id}>
                          #{f.id} · {f.ruleCode} ({f.severity})
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Decisión profesional
                    <select
                      value={decision}
                      onChange={(e) => setDecision(e.target.value as 'JUSTIFICADO' | 'CORREGIDO' | 'EXCLUIDO')}
                    >
                      <option value="JUSTIFICADO">JUSTIFICADO (conserva con sustento)</option>
                      <option value="CORREGIDO">CORREGIDO (subsanado en registro)</option>
                      <option value="EXCLUIDO">EXCLUIDO (retirado de liquidación con motivo)</option>
                    </select>
                  </label>
                  <label>
                    Motivo y criterio contable
                    <textarea
                      rows={2}
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      placeholder="Explica la verificación realizada por el operador contable…"
                      required
                    />
                  </label>
                  <label>
                    Referencia de sustento / documento (opcional)
                    <input
                      value={evidence}
                      onChange={(e) => setEvidence(e.target.value)}
                      placeholder="Ej. constancia-detraccion-991.pdf o nota-credito-E001-12"
                    />
                  </label>
                  <button className="primary-button" type="submit" disabled={actionBusy}>
                    {actionBusy ? 'Guardando…' : 'Registrar resolución'}
                  </button>
                </form>
              )}
            </div>
          )}
        </aside>
      </div>
    </div>
  )
}
