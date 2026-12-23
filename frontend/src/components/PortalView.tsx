import { useEffect, useState } from 'react'
import { CalendarClock, CheckCircle2, Download, FileSpreadsheet, ShieldCheck } from 'lucide-react'
import { getClientPortalSummary, getClientReportDownloadUrl } from '../api'
import type { ClientPortalSummary } from '../api'
import { formatCurrency } from '../lib/format'
import { periodLabel, recentPeriods } from '../lib/periods'

type PortalSection = 'resumen' | 'empresa' | 'compras' | 'ventas' | 'declaraciones' | 'calendario' | 'reportes'

export function PortalView({ section = 'resumen' }: { section?: PortalSection }) {
  const [period, setPeriod] = useState('')
  const [data, setData] = useState<ClientPortalSummary | null>(null)
  const [loadedPeriod, setLoadedPeriod] = useState<string | null>(null)
  const [error, setError] = useState('')

  const loading = loadedPeriod !== period

  useEffect(() => {
    let active = true
    getClientPortalSummary(period || undefined)
      .then((res) => {
        if (!active) return
        setError('')
        setData(res)
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : 'No se pudo cargar el portal empresarial.')
      })
      .finally(() => {
        if (active) setLoadedPeriod(period)
      })
    return () => {
      active = false
    }
  }, [period])

  if (loading && !data) {
    return <div className="panel empty-state">Cargando información autorizada de tu empresa…</div>
  }

  if (error || !data) {
    return <div className="inline-alert is-error">{error || 'Sin información disponible.'}</div>
  }

  const fmtPen = (val: number) => formatCurrency(val)
  const periodOptions = recentPeriods(6)
  const vouchers = data.vouchers.filter((voucher) =>
    section === 'compras' ? voucher.voucherType === 'COMPRA'
      : section === 'ventas' ? voucher.voucherType === 'VENTA'
        : true,
  )
  const showSummary = section === 'resumen'
  const showDeclarations = section === 'resumen' || section === 'declaraciones'
  const showObligations = section === 'resumen' || section === 'calendario'
  const showVouchers = section === 'resumen' || section === 'compras' || section === 'ventas'

  return (
    <div className="stack-gap">
      <section className="panel portal-banner">
        <div>
          <span className="badge-tag">Portal Empresarial · Acceso aislado RN-008 / RN-009</span>
          <h2>{data.company.name}</h2>
          <p>
            RUC {data.company.ruc} · Régimen {data.company.regime} · Cronograma SUNAT último dígito{' '}
            <strong>{data.company.rucLastDigit}</strong> (vencimiento referencial: {data.company.due})
          </p>
        </div>
        <div className="toolbar-actions">
          <select
            aria-label="Filtrar período del portal"
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
          >
            <option value="">Todos los períodos</option>
            {periodOptions.map((option) => (
              <option key={option} value={option}>{option} ({periodLabel(option)})</option>
            ))}
          </select>
          {(section === 'resumen' || section === 'reportes') && (
            <a
              className="primary-button link-button"
              href={getClientReportDownloadUrl(period || undefined)}
              download
            >
              <Download size={15} /> Descargar reporte CSV (Excel)
            </a>
          )}
        </div>
      </section>

      {section === 'empresa' && (
        <section className="panel">
          <div className="panel-header">
            <div>
              <h2>Información de mi empresa</h2>
              <p>Datos vinculados a tu cuenta y alcance autorizado del portal.</p>
            </div>
          </div>
          <dl className="client-company-details">
            <div><dt>Razón social</dt><dd>{data.company.name}</dd></div>
            <div><dt>RUC</dt><dd>{data.company.ruc}</dd></div>
            <div><dt>Régimen tributario</dt><dd>{data.company.regime}</dd></div>
            <div><dt>Último dígito RUC</dt><dd>{data.company.rucLastDigit}</dd></div>
            <div><dt>Vencimiento referencial</dt><dd>{data.company.due}</dd></div>
          </dl>
        </section>
      )}

      {(showSummary || section === 'reportes') && <section className="metrics" aria-label="Resumen empresarial">
        <article>
          <div className="metric-icon blue"><FileSpreadsheet size={20} /></div>
          <div>
            <span>Ventas registradas (PEN)</span>
            <strong>{fmtPen(data.metrics.salesPenTotal)}</strong>
            <small>Comprobantes recibidos por el estudio</small>
          </div>
        </article>
        <article>
          <div className="metric-icon amber"><FileSpreadsheet size={20} /></div>
          <div>
            <span>Compras registradas (PEN)</span>
            <strong>{fmtPen(data.metrics.purchasesPenTotal)}</strong>
            <small>Sujetas a validación contable</small>
          </div>
        </article>
        <article>
          <div className="metric-icon green"><CheckCircle2 size={20} /></div>
          <div>
            <span>Comprobantes verificados</span>
            <strong>{data.metrics.verifiedVouchers} / {data.metrics.totalVouchers}</strong>
            <small>{data.metrics.underReviewVouchers} en revisión interna</small>
          </div>
        </article>
        <article>
          <div className="metric-icon violet"><ShieldCheck size={20} /></div>
          <div>
            <span>Declaraciones publicadas</span>
            <strong>{data.metrics.publishedDeclarations}</strong>
            <small>Aprobadas o presentadas ante SUNAT</small>
          </div>
        </article>
      </section>}

      {showObligations && (
        <section className="panel">
          <div className="panel-header">
            <div>
              <h2><CalendarClock size={16} /> Calendario tributario</h2>
              <p>Obligaciones según régimen y último dígito de RUC ({data.company.rucLastDigit})</p>
            </div>
          </div>
          <div className="obligation-list">
            {data.obligations.map((ob) => (
              <div key={ob.code} className="obligation-row">
                <div>
                  <strong>{ob.title}</strong>
                  <span>Período {ob.period} · {ob.dueDateLabel}</span>
                </div>
                <span className={`status ${ob.status.includes('Presentada') ? 'ok' : 'pending'}`}>
                  {ob.status}
                </span>
              </div>
            ))}
            {data.obligations.length === 0 && <div className="empty-state">No hay obligaciones registradas para este período.</div>}
          </div>
        </section>
      )}

      {showDeclarations && (
        <section className="panel">
          <div className="panel-header">
            <div>
              <h2>Declaraciones aprobadas y constancias SUNAT</h2>
              <p>Los borradores internos en elaboración no se exponen hasta su autorización</p>
            </div>
          </div>
          {data.declarations.length === 0 ? (
            <div className="empty-state">No hay declaraciones publicadas para el período seleccionado.</div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Período</th>
                    <th>Obligación</th>
                    <th>Estado</th>
                    <th>Constancia / N° Orden</th>
                  </tr>
                </thead>
                <tbody>
                  {data.declarations.map((decl) => (
                    <tr key={decl.id}>
                      <td><strong>{decl.period}</strong></td>
                      <td>{decl.declarationType}</td>
                      <td><span className="status ok">{decl.status}</span></td>
                      <td>
                        {decl.officialReference ? (
                          <>
                            <strong>{decl.officialReference}</strong>
                            <span className="cell-subtitle">
                              {decl.presentedAt} · {decl.evidenceReference}
                            </span>
                          </>
                        ) : (
                          <span className="muted-copy">Autorizada internamente, próxima a presentar</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {showVouchers && <section className="panel">
        <div className="panel-header">
          <div>
            <h2>
              {section === 'compras' ? 'Compras' : section === 'ventas' ? 'Ventas' : 'Comprobantes de compras y ventas'}
              {' '}({vouchers.length})
            </h2>
            <p>Estados operativos autorizados por el estudio contable</p>
          </div>
        </div>
        {vouchers.length === 0 ? (
          <div className="empty-state">No se encontraron comprobantes registrados para este período.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Operación</th>
                  <th>Documento</th>
                  <th>Fecha</th>
                  <th>Contraparte</th>
                  <th>Total</th>
                  <th>Estado operativo</th>
                </tr>
              </thead>
              <tbody>
                {vouchers.map((v) => (
                  <tr key={v.id}>
                    <td><span className="badge-tag">{v.voucherType}</span></td>
                    <td><strong>{v.documentType} {v.series}-{v.documentNumber}</strong></td>
                    <td>{v.issueDate}</td>
                    <td className="mono-text">{v.counterpartyRuc}</td>
                    <td className="num-col">
                      <strong>
                        {new Intl.NumberFormat('es-PE', { style: 'currency', currency: v.currency }).format(v.total)}
                      </strong>
                    </td>
                    <td>
                      <span className={`status ${v.operationalStatus === 'Verificado' ? 'ok' : 'pending'}`}>
                        {v.operationalStatus}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>}

      {section === 'reportes' && (
        <section className="panel">
          <div className="panel-header">
            <div>
              <h2>Reportes de mi empresa</h2>
              <p>Descarga un archivo CSV con comprobantes del período seleccionado.</p>
            </div>
          </div>
          <p className="muted-copy">El reporte contiene únicamente información autorizada para esta empresa. La exportación queda registrada por el servidor.</p>
        </section>
      )}
    </div>
  )
}
