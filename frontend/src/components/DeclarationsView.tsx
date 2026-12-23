import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import {
  CheckCheck,
  FilePlus2,
  FileStack,
  Send,
  ShieldCheck,
} from 'lucide-react'
import {
  createDeclaration,
  createDeclarationVersion,
  decideDeclarationApproval,
  getDeclarationDetail,
  recordDeclarationPresentation,
  submitDeclarationForReview,
} from '../api'
import type { Company, Declaration, SessionUser } from '../api'
import { formatDate, formatDateTime } from '../lib/format'
import { currentPeriod } from '../lib/periods'
import { matchesQuery } from '../lib/search'

type Props = {
  companies: Company[]
  declarations: Declaration[]
  user: SessionUser
  globalQuery?: string
  onRefresh: () => void
}

export function DeclarationsView({ companies, declarations, user, globalQuery, onRefresh }: Props) {
  const [selectedId, setSelectedId] = useState<number | null>(declarations[0]?.id ?? null)
  const [detail, setDetail] = useState<Declaration | null>(null)
  const [loadedDetailKey, setLoadedDetailKey] = useState<string | null>(null)
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [textFilter, setTextFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [periodFilter, setPeriodFilter] = useState('')

  // Create draft form
  const [newCompanyRuc, setNewCompanyRuc] = useState(companies[0]?.ruc ?? '')
  const [newPeriod, setNewPeriod] = useState(() => currentPeriod())
  const [newType, setNewType] = useState('IGV_RENTA_MENSUAL')
  const [salesBase, setSalesBase] = useState('12500.00')
  const [purchasesBase, setPurchasesBase] = useState('7400.00')
  const [rentaPayment, setRentaPayment] = useState('187.50')
  const [draftNote, setDraftNote] = useState('Liquidación preliminar conciliada con comprobantes validados.')

  // Append version form
  const [versionSales, setVersionSales] = useState('')
  const [versionPurchases, setVersionPurchases] = useState('')
  const [versionNote, setVersionNote] = useState('')

  // Approval form
  const [approvalDecision, setApprovalDecision] = useState<'APROBAR' | 'DEVOLVER'>('APROBAR')
  const [approvalComment, setApprovalComment] = useState('')

  // Filing evidence form
  const [officialRef, setOfficialRef] = useState('')
  const [filingResult, setFilingResult] = useState<'PRESENTADA' | 'RECHAZADA'>('PRESENTADA')
  const [presentedAt, setPresentedAt] = useState(() => new Date().toISOString().slice(0, 10))
  const [evidenceRef, setEvidenceRef] = useState('')

  const effectiveNewCompanyRuc = newCompanyRuc || companies[0]?.ruc || ''

  const companyNames = useMemo(
    () => new Map(companies.map((c) => [c.ruc, c.name])),
    [companies],
  )

  const declarationStatuses = useMemo(
    () => [...new Set(declarations.map((declaration) => declaration.status))].sort(),
    [declarations],
  )
  const combinedQuery = `${globalQuery ?? ''} ${textFilter}`.trim()
  const hasLocalFilters = Boolean(textFilter || statusFilter || periodFilter)
  const filteredDeclarations = useMemo(
    () => declarations.filter((declaration) => {
      if (statusFilter && declaration.status !== statusFilter) return false
      if (periodFilter && !declaration.period.includes(periodFilter.trim())) return false
      const haystack = [
        declaration.declarationType,
        declaration.period,
        declaration.status,
        declaration.preparedBy,
        declaration.id,
        declaration.companyRuc,
        companyNames.get(declaration.companyRuc) ?? '',
      ].join(' ')
      return matchesQuery(haystack, combinedQuery)
    }),
    [declarations, statusFilter, periodFilter, combinedQuery, companyNames],
  )

  const activeDeclarationId = useMemo(() => {
    if (selectedId && filteredDeclarations.some((d) => d.id === selectedId)) {
      return selectedId
    }
    return filteredDeclarations[0]?.id ?? null
  }, [filteredDeclarations, selectedId])

  function clearLocalFilters() {
    setTextFilter('')
    setStatusFilter('')
    setPeriodFilter('')
  }

  const detailQueryKey = activeDeclarationId
    ? `${activeDeclarationId}:${declarations.find((d) => d.id === activeDeclarationId)?.updatedAt ?? ''}`
    : null
  const detailLoading = detailQueryKey !== null && loadedDetailKey !== detailQueryKey
  const currentDetail = activeDeclarationId && detail?.id === activeDeclarationId ? detail : null

  useEffect(() => {
    if (!activeDeclarationId || !detailQueryKey) return
    let active = true
    getDeclarationDetail(activeDeclarationId)
      .then((loaded) => {
        if (!active) return
        setDetail(loaded)
        const latestPayload = loaded.versions[0]?.payload ?? {}
        setVersionSales(String(latestPayload.ventasGravadas ?? '12500.00'))
        setVersionPurchases(String(latestPayload.comprasGravadas ?? '7400.00'))
        setVersionNote('')
      })
      .catch(() => {
        if (active) setDetail(null)
      })
      .finally(() => {
        if (active) setLoadedDetailKey(detailQueryKey)
      })
    return () => {
      active = false
    }
  }, [activeDeclarationId, detailQueryKey])

  function buildTaxPayload(ventasRaw: string, comprasRaw: string, rentaRaw: string, note: string) {
    const ventas = Number(ventasRaw) || 0
    const compras = Number(comprasRaw) || 0
    const igvVentas = +(ventas * 0.18).toFixed(2)
    const igvCompras = +(compras * 0.18).toFixed(2)
    const igvResultante = +(igvVentas - igvCompras).toFixed(2)
    return {
      formulario: 'PDT-621',
      ventasGravadas: ventas.toFixed(2),
      igvVentas: igvVentas.toFixed(2),
      comprasGravadas: compras.toFixed(2),
      igvCompras: igvCompras.toFixed(2),
      igvPorPagar: igvResultante.toFixed(2),
      pagoCuentaRenta: (Number(rentaRaw) || 0).toFixed(2),
      moneda: 'PEN',
      notaOperador: note,
    }
  }

  async function handleCreateDeclaration(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setFeedback(null)
    try {
      const created = await createDeclaration(effectiveNewCompanyRuc, {
        period: newPeriod,
        declarationType: newType,
        payload: buildTaxPayload(salesBase, purchasesBase, rentaPayment, draftNote),
      })
      setShowCreateForm(false)
      setSelectedId(created.id)
      setDetail(created)
      setFeedback({
        kind: 'ok',
        text: `Declaración #${created.id} creada en estado BORRADOR (versión 1 con huella SHA-256).`,
      })
      onRefresh()
    } catch (error) {
      setFeedback({
        kind: 'error',
        text: error instanceof Error ? error.message : 'No se pudo crear el borrador.',
      })
    } finally {
      setBusy(false)
    }
  }

  async function handleCreateVersion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!detail) return
    setBusy(true)
    setFeedback(null)
    try {
      const updated = await createDeclarationVersion(
        detail.id,
        buildTaxPayload(versionSales, versionPurchases, '200.00', versionNote || 'Nueva versión corregida por operador.'),
      )
      setDetail(updated)
      setVersionNote('')
      setFeedback({
        kind: 'ok',
        text: `Versión v${updated.currentVersion} generada sin sobrescribir las versiones anteriores.`,
      })
      onRefresh()
    } catch (error) {
      setFeedback({
        kind: 'error',
        text: error instanceof Error ? error.message : 'No se pudo crear la nueva versión.',
      })
    } finally {
      setBusy(false)
    }
  }

  async function handleSubmitReview() {
    if (!detail) return
    setBusy(true)
    setFeedback(null)
    try {
      const updated = await submitDeclarationForReview(detail.id)
      setDetail(updated)
      setFeedback({
        kind: 'ok',
        text: `Versión v${updated.currentVersion} enviada a PENDIENTE_APROBACION para doble control administrativo.`,
      })
      onRefresh()
    } catch (error) {
      setFeedback({
        kind: 'error',
        text: error instanceof Error ? error.message : 'No se pudo enviar a revisión.',
      })
    } finally {
      setBusy(false)
    }
  }

  async function handleApprovalSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!detail || !approvalComment.trim()) return
    setBusy(true)
    setFeedback(null)
    try {
      const updated = await decideDeclarationApproval(detail.id, approvalDecision, approvalComment.trim())
      setDetail(updated)
      setApprovalComment('')
      setFeedback({
        kind: 'ok',
        text: approvalDecision === 'APROBAR'
          ? 'Declaración aprobada internamente. Ya puede registrarse la constancia oficial de presentación.'
          : 'Declaración devuelta con observaciones al operador preparador.',
      })
      onRefresh()
    } catch (error) {
      setFeedback({
        kind: 'error',
        text: error instanceof Error ? error.message : 'No se pudo registrar la decisión.',
      })
    } finally {
      setBusy(false)
    }
  }

  async function handlePresentationSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!detail || !officialRef.trim() || !evidenceRef.trim()) return
    setBusy(true)
    setFeedback(null)
    try {
      const updated = await recordDeclarationPresentation(detail.id, {
        officialReference: officialRef.trim(),
        result: filingResult,
        presentedAt,
        evidenceReference: evidenceRef.trim(),
      })
      setDetail(updated)
      setOfficialRef('')
      setEvidenceRef('')
      setFeedback({
        kind: 'ok',
        text: `Presentación oficial (${filingResult}) registrada con referencia ${updated.presentations.at(-1)?.officialReference ?? ''}.`,
      })
      onRefresh()
    } catch (error) {
      setFeedback({
        kind: 'error',
        text: error instanceof Error ? error.message : 'No se pudo registrar la constancia de presentación.',
      })
    } finally {
      setBusy(false)
    }
  }

  const canModifyDraft = user.role === 'OPERATOR'
    && currentDetail
    && currentDetail.preparedBy === user.username
    && (currentDetail.status === 'BORRADOR' || currentDetail.status === 'OBSERVADA')

  const canApprove = user.role === 'ADMIN'
    && currentDetail
    && currentDetail.status === 'PENDIENTE_APROBACION'

  const canRecordFiling = currentDetail && currentDetail.status === 'APROBADA'

  return (
    <div className="stack-gap">
      {feedback && (
        <div className={`inline-alert ${feedback.kind === 'error' ? 'is-error' : 'is-ok'}`} role="status">
          {feedback.text}
        </div>
      )}

      {user.role === 'OPERATOR' && (
        <section className="panel">
          <div className="panel-header wrap-header">
            <div>
              <h2>Preparación de declaraciones tributarias</h2>
              <p>Flujo con doble control: el operador prepara versiones inmutables y un administrador distinto aprueba</p>
            </div>
            <button
              type="button"
              className="primary-button"
              onClick={() => setShowCreateForm((prev) => !prev)}
            >
              <FilePlus2 size={16} /> {showCreateForm ? 'Cerrar formulario' : 'Preparar declaración'}
            </button>
          </div>

          {showCreateForm && (
            <form className="grid-form" onSubmit={(e) => void handleCreateDeclaration(e)}>
              <label>
                Empresa
                <select value={effectiveNewCompanyRuc} onChange={(e) => setNewCompanyRuc(e.target.value)} required>
                  {companies.map((c) => (
                    <option key={c.ruc} value={c.ruc}>{c.name} ({c.ruc})</option>
                  ))}
                </select>
              </label>
              <label>
                Período (AAAA-MM)
                <input
                  value={newPeriod}
                  onChange={(e) => setNewPeriod(e.target.value)}
                  pattern="\d{4}-(0[1-9]|1[0-2])"
                  required
                />
              </label>
              <label>
                Tipo de obligación
                <select value={newType} onChange={(e) => setNewType(e.target.value)}>
                  <option value="IGV_RENTA_MENSUAL">IGV_RENTA_MENSUAL (PDT 621)</option>
                  <option value="PLAME_RETENCIONES">PLAME_RETENCIONES</option>
                  <option value="ITAN_ANUAL">ITAN_ANUAL</option>
                </select>
              </label>
              <label>
                Base Ventas Gravadas (PEN)
                <input type="number" step="0.01" value={salesBase} onChange={(e) => setSalesBase(e.target.value)} required />
              </label>
              <label>
                Base Compras Gravadas (PEN)
                <input type="number" step="0.01" value={purchasesBase} onChange={(e) => setPurchasesBase(e.target.value)} required />
              </label>
              <label>
                Pago a cuenta Renta (PEN)
                <input type="number" step="0.01" value={rentaPayment} onChange={(e) => setRentaPayment(e.target.value)} required />
              </label>
              <label className="full-span">
                Nota de trabajo del operador
                <input value={draftNote} onChange={(e) => setDraftNote(e.target.value)} required />
              </label>
              <div className="full-span">
                <button className="primary-button" type="submit" disabled={busy}>
                  {busy ? 'Guardando borrador…' : 'Crear borrador v1'}
                </button>
              </div>
            </form>
          )}
        </section>
      )}

      <div className="split-workspace">
        <section className="panel">
          <div className="panel-header wrap-header">
            <div>
              <h2>Declaraciones registradas ({filteredDeclarations.length}{filteredDeclarations.length !== declarations.length ? ` de ${declarations.length}` : ''})</h2>
              <p>Haz clic en una fila para revisar versiones, aprobaciones y constancias SUNAT</p>
            </div>
            <div className="filter-bar">
              <input
                aria-label="Buscar declaración"
                placeholder="Empresa, tipo, período, usuario…"
                value={textFilter}
                onChange={(e) => setTextFilter(e.target.value)}
              />
              <select
                aria-label="Filtrar por estado de declaración"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="">Todos los estados</option>
                {declarationStatuses.map((status) => (
                  <option key={status} value={status}>{status}</option>
                ))}
              </select>
              <input
                aria-label="Filtrar declaraciones por período"
                placeholder="Período (ej. 2026-12)"
                value={periodFilter}
                onChange={(e) => setPeriodFilter(e.target.value)}
              />
              {hasLocalFilters && (
                <button type="button" className="link-action" onClick={clearLocalFilters}>
                  Limpiar filtros
                </button>
              )}
            </div>
          </div>
          {filteredDeclarations.length === 0 ? (
            <div className="empty-state">
              No hay declaraciones para los criterios seleccionados.
              {hasLocalFilters && (
                <button type="button" className="link-action" onClick={clearLocalFilters}>Limpiar filtros</button>
              )}
            </div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Empresa / Obligación</th>
                    <th>Período</th>
                    <th>Versión</th>
                    <th>Estado</th>
                    <th>Preparada por</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredDeclarations.map((decl) => (
                    <tr
                      key={decl.id}
                      className={`clickable-row ${activeDeclarationId === decl.id ? 'selected-row' : ''}`}
                      tabIndex={0}
                      aria-selected={activeDeclarationId === decl.id}
                      onClick={() => setSelectedId(decl.id)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault()
                          setSelectedId(decl.id)
                        }
                      }}
                    >
                      <td>
                        <strong>{companyNames.get(decl.companyRuc) || decl.companyRuc}</strong>
                        <span className="cell-subtitle">{decl.declarationType} · #{decl.id}</span>
                      </td>
                      <td>{decl.period}</td>
                      <td>v{decl.currentVersion}</td>
                      <td>
                        <span className={`status ${
                          decl.status === 'APROBADA' || decl.status === 'PRESENTADA'
                            ? 'ok'
                            : decl.status === 'OBSERVADA' || decl.status === 'RECHAZADA'
                              ? 'danger'
                              : 'pending'
                        }`}>
                          {decl.status}
                        </span>
                      </td>
                      <td>
                        {decl.preparedBy}
                        <span className="cell-subtitle">{formatDate(decl.updatedAt)}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <aside className="panel inspector-panel">
          {detailLoading ? (
            <div className="empty-state">Cargando expediente de declaración…</div>
          ) : !currentDetail ? (
            <div className="empty-state">Selecciona una declaración para ver su ciclo de vida.</div>
          ) : (
            <div className="inspector-body">
              <div className="inspector-header">
                <div>
                  <span className="badge-tag">Expediente #{currentDetail.id} · v{currentDetail.currentVersion}</span>
                  <h2>{companyNames.get(currentDetail.companyRuc) || currentDetail.companyRuc}</h2>
                  <p>{currentDetail.declarationType} · Período {currentDetail.period} · Estado actual: <strong>{currentDetail.status}</strong></p>
                </div>
              </div>

              {canModifyDraft && (
                <div className="action-card">
                  <div className="action-row-between">
                    <strong>Acciones del operador preparador</strong>
                    <button
                      type="button"
                      className="primary-button"
                      disabled={busy}
                      onClick={() => void handleSubmitReview()}
                    >
                      <Send size={14} /> Enviar v{currentDetail.currentVersion} a aprobación
                    </button>
                  </div>
                  <form className="compact-form" onSubmit={(e) => void handleCreateVersion(e)}>
                    <p className="muted-copy">¿Necesitas ajustar importes antes de enviar? Genera una nueva versión numerada:</p>
                    <div className="two-cols">
                      <label>
                        Ventas gravadas (PEN)
                        <input type="number" step="0.01" value={versionSales} onChange={(e) => setVersionSales(e.target.value)} required />
                      </label>
                      <label>
                        Compras gravadas (PEN)
                        <input type="number" step="0.01" value={versionPurchases} onChange={(e) => setVersionPurchases(e.target.value)} required />
                      </label>
                    </div>
                    <label>
                      Resumen del cambio en nueva versión
                      <input
                        value={versionNote}
                        onChange={(e) => setVersionNote(e.target.value)}
                        placeholder="Ej. Se excluyó factura observada y se recalculó crédito fiscal"
                        required
                      />
                    </label>
                    <button className="secondary-button" type="submit" disabled={busy}>
                      Guardar nueva versión (v{currentDetail.currentVersion + 1})
                    </button>
                  </form>
                </div>
              )}

              {canApprove && (
                <div className="action-card">
                  <h3><ShieldCheck size={15} /> Doble control administrativo (RN-018 / RN-019)</h3>
                  {currentDetail.preparedBy === user.username ? (
                    <p className="muted-copy">
                      Bloqueo de seguridad activo: preparaste esta declaración ({currentDetail.preparedBy}), por lo que otro administrador debe aprobarla.
                    </p>
                  ) : (
                    <form className="compact-form" onSubmit={(e) => void handleApprovalSubmit(e)}>
                      <label>
                        Decisión sobre versión v{currentDetail.currentVersion}
                        <select
                          value={approvalDecision}
                          onChange={(e) => setApprovalDecision(e.target.value as 'APROBAR' | 'DEVOLVER')}
                        >
                          <option value="APROBAR">APROBAR internamente versión v{currentDetail.currentVersion}</option>
                          <option value="DEVOLVER">DEVOLVER con observaciones al operador</option>
                        </select>
                      </label>
                      <label>
                        Sustento / comentario de supervisión
                        <textarea
                          rows={2}
                          value={approvalComment}
                          onChange={(e) => setApprovalComment(e.target.value)}
                          placeholder="Indica la conformidad del cruce o las correcciones solicitadas…"
                          required
                        />
                      </label>
                      <button className="primary-button" type="submit" disabled={busy}>
                        <CheckCheck size={15} /> Confirmar decisión administrativa
                      </button>
                    </form>
                  )}
                </div>
              )}

              {canRecordFiling && (
                <div className="action-card">
                  <h3>Registrar presentación realizada en canal oficial SUNAT (RN-020)</h3>
                  <form className="compact-form" onSubmit={(e) => void handlePresentationSubmit(e)}>
                    <div className="two-cols">
                      <label>
                        N° de Orden / Referencia SUNAT
                        <input
                          value={officialRef}
                          onChange={(e) => setOfficialRef(e.target.value)}
                          placeholder="Ej. SUNAT-ORD-20261218-90211"
                          required
                        />
                      </label>
                      <label>
                        Fecha de presentación
                        <input
                          type="date"
                          value={presentedAt}
                          onChange={(e) => setPresentedAt(e.target.value)}
                          required
                        />
                      </label>
                    </div>
                    <div className="two-cols">
                      <label>
                        Resultado oficial
                        <select
                          value={filingResult}
                          onChange={(e) => setFilingResult(e.target.value as 'PRESENTADA' | 'RECHAZADA')}
                        >
                          <option value="PRESENTADA">PRESENTADA conforme</option>
                          <option value="RECHAZADA">RECHAZADA por canal oficial</option>
                        </select>
                      </label>
                      <label>
                        Constancia / archivo respaldo
                        <input
                          value={evidenceRef}
                          onChange={(e) => setEvidenceRef(e.target.value)}
                          placeholder="constancia-pdt621-firmada.pdf"
                          required
                        />
                      </label>
                    </div>
                    <button className="primary-button" type="submit" disabled={busy}>
                      Registrar constancia oficial
                    </button>
                  </form>
                </div>
              )}

              <div className="trace-box">
                <h3><FileStack size={15} /> Versiones inmutables ({currentDetail.versions.length})</h3>
                <div className="finding-list">
                  {currentDetail.versions.map((ver) => (
                    <div key={ver.id} className="finding-card">
                      <div className="finding-top">
                        <strong>Versión v{ver.version}</strong>
                        <span className="mono-text">SHA-256: {ver.sha256.slice(0, 16)}…</span>
                      </div>
                      <small className="muted-copy">
                        Creada por {ver.createdBy} · {formatDateTime(ver.createdAt)}
                      </small>
                      <pre className="code-snippet">{JSON.stringify(ver.payload, null, 2)}</pre>
                    </div>
                  ))}
                </div>
              </div>

              <div className="trace-box">
                <h3>Revisiones y aprobaciones ({currentDetail.approvals.length})</h3>
                {currentDetail.approvals.length === 0 ? (
                  <p className="muted-copy">Aún no registra decisiones de revisión administrativa.</p>
                ) : (
                  <div className="resolution-list">
                    {currentDetail.approvals.map((app) => (
                      <div key={app.id} className="resolution-item">
                        <strong>{app.decision} · por {app.approvedBy}</strong>
                        <p>{app.comment}</p>
                        <small>{formatDateTime(app.createdAt)}</small>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="trace-box">
                <h3>Constancias de presentación oficial ({currentDetail.presentations.length})</h3>
                {currentDetail.presentations.length === 0 ? (
                  <p className="muted-copy">Pendiente de presentación en SUNAT Operaciones en Línea.</p>
                ) : (
                  <div className="resolution-list">
                    {currentDetail.presentations.map((pres) => (
                      <div key={pres.id} className="resolution-item">
                        <strong>{pres.result} · Ref. {pres.officialReference}</strong>
                        <p>Constancia: {pres.evidenceReference} · Fecha oficial: {pres.presentedAt}</p>
                        <small>
                          Registrado por {pres.recordedBy} · Envío automático: {pres.automaticSubmission ? 'Sí' : 'No (supervisado)'}
                        </small>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  )
}
