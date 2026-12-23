import { useEffect, useMemo, useState } from 'react'
import { Copy, Download, FileArchive } from 'lucide-react'
import { getImportBatchCsvUrl, getImportHistory } from '../api'
import type { Company, ImportHistoryItem } from '../api'
import { formatDateTime } from '../lib/format'
import { matchesQuery } from '../lib/search'
import { PanelHeader } from './PanelHeader'

function batchStatusLabel(status: string): string {
  const labels: Record<string, string> = {
    COMPLETED: 'Completado',
    FAILED: 'Fallido',
    PARTIAL: 'Parcial',
  }
  return labels[status.toUpperCase()] ?? status
}

export function DocumentosView({ companies }: { companies: Company[] }) {
  const [batches, setBatches] = useState<ImportHistoryItem[]>([])
  const [loadedKey, setLoadedKey] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [companyFilter, setCompanyFilter] = useState('')
  const [textFilter, setTextFilter] = useState('')
  const [copiedSha, setCopiedSha] = useState('')

  const loading = loadedKey !== companyFilter

  useEffect(() => {
    let active = true
    getImportHistory(companyFilter || undefined)
      .then((items) => {
        if (!active) return
        setError('')
        setBatches(items)
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : 'No se pudo cargar el historial documental.')
      })
      .finally(() => {
        if (active) setLoadedKey(companyFilter)
      })
    return () => {
      active = false
    }
  }, [companyFilter])

  const companyNames = useMemo(
    () => new Map(companies.map((company) => [company.ruc, company.name])),
    [companies],
  )

  const filteredBatches = useMemo(
    () => batches.filter((batch) => matchesQuery(
      `${batch.filename} ${batch.companyRuc} ${batch.period} ${batch.status} ${batch.submittedBy} ${batch.sourceSha256} ${batch.origin}`,
      textFilter,
    )),
    [batches, textFilter],
  )

  async function copySha(sha: string) {
    try {
      await navigator.clipboard.writeText(sha)
      setCopiedSha(sha)
      window.setTimeout(() => setCopiedSha(''), 1800)
    } catch {
      setCopiedSha('')
    }
  }

  return (
    <section className="panel">
      <PanelHeader
        title="Centro documental · lotes importados"
        subtitle="Cada lote conserva el archivo de origen, su huella SHA-256, el operador y los resultados de la validación"
      />

      <div className="filter-bar document-filters">
        <select
          aria-label="Filtrar documentos por empresa"
          value={companyFilter}
          onChange={(event) => setCompanyFilter(event.target.value)}
        >
          <option value="">Todas las empresas</option>
          {companies.map((company) => (
            <option key={company.ruc} value={company.ruc}>{company.name}</option>
          ))}
        </select>
        <input
          aria-label="Buscar documento"
          placeholder="Archivo, SHA-256, período, operador…"
          value={textFilter}
          onChange={(event) => setTextFilter(event.target.value)}
        />
        {(companyFilter || textFilter) && (
          <button
            type="button"
            className="link-action"
            onClick={() => { setCompanyFilter(''); setTextFilter('') }}
          >
            Limpiar filtros
          </button>
        )}
        <span className="muted-copy">{filteredBatches.length} lote(s)</span>
      </div>

      {error && <div className="inline-alert is-error">{error}</div>}

      {loading ? (
        <div className="empty-state">Cargando lotes documentales autorizados…</div>
      ) : filteredBatches.length === 0 ? (
        <div className="empty-state">No hay lotes importados para estos criterios.</div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Lote</th>
                <th>Empresa / Período</th>
                <th>Archivo y huella</th>
                <th>Resultado</th>
                <th>Operador / Fecha</th>
                <th>Descarga</th>
              </tr>
            </thead>
            <tbody>
              {filteredBatches.map((batch) => (
                <tr key={batch.id}>
                  <td>
                    <strong>#{batch.id}</strong>
                    <span className="cell-subtitle">{batch.origin}</span>
                  </td>
                  <td>
                    {companyNames.get(batch.companyRuc) ?? batch.companyRuc}
                    <span className="cell-subtitle">{batch.companyRuc} · {batch.period}</span>
                  </td>
                  <td>
                    <strong>{batch.filename}</strong>
                    <span className="cell-subtitle mono-text" title={batch.sourceSha256}>
                      SHA-256: {batch.sourceSha256.slice(0, 18)}…
                      <button
                        type="button"
                        className="icon-link"
                        aria-label="Copiar huella SHA-256"
                        onClick={() => void copySha(batch.sourceSha256)}
                      >
                        <Copy size={12} /> {copiedSha === batch.sourceSha256 ? 'Copiado' : ''}
                      </button>
                    </span>
                  </td>
                  <td>
                    <span className={`status ${batch.rejected > 0 ? 'pending' : 'ok'}`}>{batchStatusLabel(batch.status)}</span>
                    <span className="cell-subtitle">
                      +{batch.inserted} nuevos · {batch.skipped} omitidos · {batch.rejected} rechazados
                    </span>
                  </td>
                  <td>
                    {batch.submittedBy}
                    <span className="cell-subtitle">{formatDateTime(batch.createdAt)}</span>
                  </td>
                  <td>
                    <a
                      className="secondary-button"
                      href={getImportBatchCsvUrl(batch.id)}
                      download
                      title="Descarga reconstruida del CSV; la operación queda auditada"
                    >
                      <Download size={14} /> CSV
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className="document-note">
        <FileArchive size={14} /> La descarga reconstruye el CSV a partir de los comprobantes conservados y queda
        registrada en auditoría. El archivo original no se almacena en el repositorio documental.
      </p>
    </section>
  )
}
