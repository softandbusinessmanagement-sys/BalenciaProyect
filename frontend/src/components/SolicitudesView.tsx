import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { CheckCircle2, MessageSquareText, Send, X } from 'lucide-react'
import { createServiceRequest, getServiceRequests, respondServiceRequest } from '../api'
import type { Company, ServiceRequest, SessionUser } from '../api'
import { formatDateTime } from '../lib/format'
import { matchesQuery } from '../lib/search'

type Props = {
  companies: Company[]
  user: SessionUser
}

function requestTone(status: string): 'ok' | 'pending' {
  return status === 'RESUELTA' || status === 'CERRADA' ? 'ok' : 'pending'
}

export function SolicitudesView({ companies, user }: Props) {
  const [requests, setRequests] = useState<ServiceRequest[]>([])
  const [loadedTick, setLoadedTick] = useState<number | null>(null)
  const [error, setError] = useState('')
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)
  const [reloadTick, setReloadTick] = useState(0)
  const [busy, setBusy] = useState(false)

  const [showForm, setShowForm] = useState(false)
  const [newCompany, setNewCompany] = useState(companies[0]?.ruc ?? '')
  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')

  const [statusFilter, setStatusFilter] = useState('')
  const [textFilter, setTextFilter] = useState('')
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [responseText, setResponseText] = useState('')
  const [responseStatus, setResponseStatus] = useState<'EN_REVISION' | 'RESUELTA' | 'CERRADA'>('RESUELTA')

  const internal = user.role === 'ADMIN' || user.role === 'OPERATOR'
  const loading = loadedTick !== reloadTick
  const effectiveCompany = newCompany || companies[0]?.ruc || ''
  const companyNames = useMemo(
    () => new Map(companies.map((company) => [company.ruc, company.name])),
    [companies],
  )

  useEffect(() => {
    let active = true
    getServiceRequests()
      .then((data) => {
        if (!active) return
        setError('')
        setRequests(data)
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : 'No se pudieron cargar las solicitudes.')
      })
      .finally(() => {
        if (active) setLoadedTick(reloadTick)
      })
    return () => {
      active = false
    }
  }, [reloadTick])

  const statuses = useMemo(
    () => [...new Set(requests.map((request) => request.status))].sort(),
    [requests],
  )

  const filteredRequests = useMemo(
    () => requests.filter((request) => {
      if (statusFilter && request.status !== statusFilter) return false
      const haystack = [
        request.subject,
        request.message,
        request.response ?? '',
        request.status,
        request.createdBy,
        request.respondedBy ?? '',
        request.companyRuc,
        companyNames.get(request.companyRuc) ?? '',
      ].join(' ')
      return matchesQuery(haystack, textFilter)
    }),
    [requests, statusFilter, textFilter, companyNames],
  )

  const selectedRequest = useMemo(
    () => filteredRequests.find((request) => request.id === selectedId) ?? filteredRequests[0] ?? null,
    [filteredRequests, selectedId],
  )

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!effectiveCompany) {
      setFeedback({ kind: 'error', text: 'No hay una empresa disponible para tu cuenta.' })
      return
    }
    setBusy(true)
    setFeedback(null)
    try {
      const created = await createServiceRequest({
        companyRuc: effectiveCompany,
        subject: subject.trim(),
        message: message.trim(),
      })
      setSubject('')
      setMessage('')
      setShowForm(false)
      setSelectedId(created.id)
      setFeedback({ kind: 'ok', text: `Solicitud #${created.id} registrada. El estudio la revisará y responderá por este medio.` })
      setReloadTick((tick) => tick + 1)
    } catch (err) {
      setFeedback({ kind: 'error', text: err instanceof Error ? err.message : 'No se pudo registrar la solicitud.' })
    } finally {
      setBusy(false)
    }
  }

  async function handleRespond(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selectedRequest || !responseText.trim()) return
    setBusy(true)
    setFeedback(null)
    try {
      const updated = await respondServiceRequest(selectedRequest.id, {
        response: responseText.trim(),
        status: responseStatus,
      })
      setResponseText('')
      setFeedback({ kind: 'ok', text: `Solicitud #${updated.id} respondida y marcada como ${updated.status}.` })
      setReloadTick((tick) => tick + 1)
    } catch (err) {
      setFeedback({ kind: 'error', text: err instanceof Error ? err.message : 'No se pudo registrar la respuesta.' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="stack-gap">
      {feedback && (
        <div className={`inline-alert ${feedback.kind === 'error' ? 'is-error' : 'is-ok'}`} role="status">
          {feedback.text}
        </div>
      )}
      {error && <div className="inline-alert is-error" role="alert">{error}</div>}

      <section className="panel">
        <div className="panel-header wrap-header">
          <div>
            <h2><MessageSquareText size={16} /> Solicitudes y consultas</h2>
            <p>Canal trazable entre las empresas y el estudio: cada pedido y respuesta queda registrado con su autor.</p>
          </div>
          <button type="button" className="primary-button" onClick={() => setShowForm((open) => !open)}>
            {showForm ? <X size={15} /> : <MessageSquareText size={15} />}
            {showForm ? 'Cerrar formulario' : 'Nueva solicitud'}
          </button>
        </div>

        {showForm && (
          <form className="grid-form" onSubmit={(event) => void handleCreate(event)}>
            <label>
              Empresa
              <select value={effectiveCompany} onChange={(event) => setNewCompany(event.target.value)} required>
                {companies.map((company) => (
                  <option key={company.ruc} value={company.ruc}>{company.name} ({company.ruc})</option>
                ))}
              </select>
            </label>
            <label>
              Asunto
              <input
                value={subject}
                onChange={(event) => setSubject(event.target.value)}
                maxLength={160}
                placeholder="Ej. Consulta sobre crédito fiscal de diciembre"
                required
              />
            </label>
            <label className="full-span">
              Detalle de la consulta
              <textarea
                rows={3}
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                maxLength={4000}
                placeholder="Describe el comprobante, período o documento involucrado."
                required
              />
            </label>
            <div className="full-span">
              <button type="submit" className="primary-button" disabled={busy || !companies.length}>
                <Send size={15} /> {busy ? 'Registrando…' : 'Enviar al estudio'}
              </button>
            </div>
          </form>
        )}
      </section>

      <div className="split-workspace">
        <section className="panel">
          <div className="panel-header wrap-header">
            <div>
              <h2>Solicitudes registradas ({filteredRequests.length}{filteredRequests.length !== requests.length ? ` de ${requests.length}` : ''})</h2>
              <p>Selecciona una fila para ver el detalle y su respuesta.</p>
            </div>
            <div className="filter-bar">
              <input
                aria-label="Buscar solicitud"
                placeholder="Asunto, empresa, usuario…"
                value={textFilter}
                onChange={(event) => setTextFilter(event.target.value)}
              />
              <select
                aria-label="Filtrar por estado de solicitud"
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
              >
                <option value="">Todos los estados</option>
                {statuses.map((status) => <option key={status} value={status}>{status}</option>)}
              </select>
              {(textFilter || statusFilter) && (
                <button type="button" className="link-action" onClick={() => { setTextFilter(''); setStatusFilter('') }}>
                  Limpiar
                </button>
              )}
            </div>
          </div>

          {loading ? (
            <div className="empty-state">Cargando solicitudes autorizadas…</div>
          ) : filteredRequests.length === 0 ? (
            <div className="empty-state">No hay solicitudes para mostrar con estos criterios.</div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Empresa / Asunto</th>
                    <th>Estado</th>
                    <th>Creada por</th>
                    <th>Actualizada</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRequests.map((request) => {
                    const isSelected = selectedRequest?.id === request.id
                    return (
                      <tr
                        key={request.id}
                        className={`clickable-row ${isSelected ? 'selected-row' : ''}`}
                        tabIndex={0}
                        aria-selected={isSelected}
                        onClick={() => setSelectedId(request.id)}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault()
                            setSelectedId(request.id)
                          }
                        }}
                      >
                        <td>
                          <strong>{request.subject}</strong>
                          <span className="cell-subtitle">
                            {companyNames.get(request.companyRuc) ?? request.companyRuc} · #{request.id}
                          </span>
                        </td>
                        <td>
                          <span className={`status ${requestTone(request.status)}`}>{request.status}</span>
                          {request.response && <span className="cell-subtitle">Con respuesta</span>}
                        </td>
                        <td>{request.createdBy}</td>
                        <td className="nowrap-col">{formatDateTime(request.updatedAt)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <aside className="panel inspector-panel">
          {!selectedRequest ? (
            <div className="empty-state">Selecciona una solicitud para ver su detalle.</div>
          ) : (
            <div className="inspector-body">
              <div className="inspector-header">
                <div>
                  <span className="badge-tag">Solicitud #{selectedRequest.id}</span>
                  <h2>{selectedRequest.subject}</h2>
                  <p>
                    {companyNames.get(selectedRequest.companyRuc) ?? selectedRequest.companyRuc}
                    {' · '}{selectedRequest.status}
                    {' · '}{formatDateTime(selectedRequest.createdAt)}
                  </p>
                </div>
              </div>

              <div className="trace-box">
                <h3>Consulta original</h3>
                <p className="muted-copy">Por {selectedRequest.createdBy}</p>
                <p>{selectedRequest.message}</p>
              </div>

              <div className="trace-box">
                <h3>Respuesta del estudio</h3>
                {selectedRequest.response ? (
                  <>
                    <p>{selectedRequest.response}</p>
                    <small className="muted-copy">
                      Por {selectedRequest.respondedBy} · {formatDateTime(selectedRequest.updatedAt)}
                    </small>
                  </>
                ) : (
                  <p className="muted-copy">Aún sin respuesta. El equipo contable la revisará.</p>
                )}
              </div>

              {internal && selectedRequest.status !== 'CERRADA' && (
                <form className="compact-form" onSubmit={(event) => void handleRespond(event)}>
                  <h3><CheckCircle2 size={15} /> Responder solicitud</h3>
                  <label>
                    Respuesta
                    <textarea
                      rows={3}
                      value={responseText}
                      onChange={(event) => setResponseText(event.target.value)}
                      placeholder="Explica la revisión realizada o el documento solicitado…"
                      required
                    />
                  </label>
                  <label>
                    Nuevo estado
                    <select
                      value={responseStatus}
                      onChange={(event) => setResponseStatus(event.target.value as 'EN_REVISION' | 'RESUELTA' | 'CERRADA')}
                    >
                      <option value="EN_REVISION">EN_REVISION</option>
                      <option value="RESUELTA">RESUELTA</option>
                      <option value="CERRADA">CERRADA</option>
                    </select>
                  </label>
                  <button type="submit" className="primary-button" disabled={busy}>
                    <Send size={14} /> {busy ? 'Guardando…' : 'Registrar respuesta'}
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
