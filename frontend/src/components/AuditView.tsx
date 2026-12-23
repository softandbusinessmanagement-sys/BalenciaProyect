import { useEffect, useState } from 'react'
import { ArrowRight, Filter, RefreshCw, X } from 'lucide-react'
import { getAuditEvents } from '../api'
import type { AuditEvent, Company } from '../api'
import { useDebouncedValue } from '../hooks/useDebouncedValue'
import { formatDateTime } from '../lib/format'

type Props = {
  companies: Company[]
}

const ENTITY_OPTIONS = [
  'SEGURIDAD',
  'EMPRESA',
  'USUARIO',
  'ASIGNACION',
  'IMPORTACION',
  'COMPROBANTE',
  'OBSERVACION',
  'DECLARACION',
  'PORTAL_CLIENTE',
]

export function AuditView({ companies }: Props) {
  const [events, setEvents] = useState<AuditEvent[]>([])
  const [loadedKey, setLoadedKey] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [companyRuc, setCompanyRuc] = useState('')
  const [entityType, setEntityType] = useState('')
  const [actor, setActor] = useState('')
  const [operation, setOperation] = useState('')
  const [reloadTick, setReloadTick] = useState(0)

  const debouncedActor = useDebouncedValue(actor)
  const debouncedOperation = useDebouncedValue(operation)
  const hasFilters = Boolean(companyRuc || entityType || actor || operation)

  const queryKey = `${companyRuc}|${entityType}|${debouncedActor}|${debouncedOperation}|${reloadTick}`
  const loading = loadedKey !== queryKey

  useEffect(() => {
    let active = true
    getAuditEvents({
      empresaRuc: companyRuc || undefined,
      entidad: entityType || undefined,
      actor: debouncedActor || undefined,
      operacion: debouncedOperation || undefined,
    })
      .then((loaded) => {
        if (!active) return
        setError('')
        setEvents(loaded)
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : 'No se pudo consultar la auditoría.')
      })
      .finally(() => {
        if (active) setLoadedKey(queryKey)
      })
    return () => {
      active = false
    }
  }, [companyRuc, entityType, debouncedActor, debouncedOperation, queryKey])

  return (
    <section className="panel">
      <div className="panel-header wrap-header">
        <div>
          <h2>Registro inmutable de auditoría y trazabilidad ({events.length})</h2>
          <p>Historial de accesos, importaciones, resoluciones, aprobaciones y cambios con estado anterior y nuevo (RF-058 a RF-060)</p>
        </div>
        <button
          type="button"
          className="secondary-button"
          onClick={() => setReloadTick((n) => n + 1)}
        >
          <RefreshCw size={14} /> Actualizar bitácora
        </button>
      </div>

      <div className="audit-filters">
        <div className="filter-label"><Filter size={14} /> Filtros:</div>
        <select
          aria-label="Filtrar auditoría por empresa"
          value={companyRuc}
          onChange={(e) => setCompanyRuc(e.target.value)}
        >
          <option value="">Todas las empresas</option>
          {companies.map((c) => (
            <option key={c.ruc} value={c.ruc}>{c.name} ({c.ruc})</option>
          ))}
        </select>
        <select
          aria-label="Filtrar por tipo de entidad"
          value={entityType}
          onChange={(e) => setEntityType(e.target.value)}
        >
          <option value="">Todas las entidades</option>
          {ENTITY_OPTIONS.map((ent) => (
            <option key={ent} value={ent}>{ent}</option>
          ))}
        </select>
        <input
          aria-label="Filtrar por usuario"
          placeholder="Usuario (ej. operador.demo)"
          value={actor}
          onChange={(e) => setActor(e.target.value)}
        />
        <input
          aria-label="Filtrar por operación"
          placeholder="Operación (ej. APROBACION)"
          value={operation}
          onChange={(e) => setOperation(e.target.value)}
        />
        {hasFilters && (
          <button
            type="button"
            className="link-action"
            onClick={() => {
              setCompanyRuc('')
              setEntityType('')
              setActor('')
              setOperation('')
            }}
          >
            <X size={13} /> Limpiar filtros
          </button>
        )}
      </div>

      {error && <div className="inline-alert is-error">{error}</div>}

      {loading ? (
        <div className="empty-state">Cargando bitácora de trazabilidad…</div>
      ) : events.length === 0 ? (
        <div className="empty-state">No existen eventos auditables con los filtros seleccionados.</div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Fecha y hora</th>
                <th>Responsable</th>
                <th>Empresa</th>
                <th>Entidad / ID</th>
                <th>Operación</th>
                <th>Trazabilidad (Antes → Después)</th>
              </tr>
            </thead>
            <tbody>
              {events.map((ev) => (
                <tr key={ev.id}>
                  <td className="nowrap-col">{formatDateTime(ev.occurredAt)}</td>
                  <td><strong>{ev.actor}</strong></td>
                  <td>{ev.companyRuc || 'Estudio'}</td>
                  <td>
                    <span className="badge-tag">{ev.entityType}</span>
                    <span className="cell-subtitle mono-text">{ev.entityId}</span>
                  </td>
                  <td><strong className="mono-text">{ev.operation}</strong></td>
                  <td>
                    <div className="diff-cell">
                      {ev.beforeValues && <span className="diff-before">{ev.beforeValues}</span>}
                      {ev.beforeValues && ev.afterValues && <ArrowRight size={13} />}
                      {ev.afterValues && <span className="diff-after">{ev.afterValues}</span>}
                      {!ev.beforeValues && !ev.afterValues && <span className="muted-copy">—</span>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
