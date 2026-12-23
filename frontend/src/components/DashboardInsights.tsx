import type { Declaration, Voucher } from '../api'
import { PanelHeader } from './PanelHeader'

export function DashboardInsights({
  vouchers,
  declarations,
}: {
  vouchers: Voucher[]
  declarations: Declaration[]
}) {
  const periods = [...new Set([
    ...vouchers.map((voucher) => voucher.period),
    ...declarations.map((declaration) => declaration.period),
  ])].sort().slice(-4)
  const activity = periods.map((period) => ({
    period,
    vouchers: vouchers.filter((voucher) => voucher.period === period).length,
    declarations: declarations.filter((declaration) => declaration.period === period).length,
  }))
  const maximumActivity = Math.max(1, ...activity.flatMap((item) => [item.vouchers, item.declarations]))

  const presented = declarations.filter((declaration) => declaration.status === 'PRESENTADA').length
  const approved = declarations.filter((declaration) => declaration.status === 'APROBADA').length
  const inProgress = declarations.filter((declaration) =>
    ['BORRADOR', 'PENDIENTE_APROBACION', 'OBSERVADA'].includes(declaration.status),
  ).length
  const other = declarations.length - presented - approved - inProgress
  const declarationStates = [
    { label: 'Presentadas', value: presented, color: '#2f68d8' },
    { label: 'Aprobadas', value: approved, color: '#75a6ef' },
    { label: 'En proceso', value: inProgress, color: '#e9ae4b' },
    { label: 'Otros estados', value: other, color: '#aab4c3' },
  ]
  let chartEnd = 0
  const chartStops = declarationStates
    .filter((state) => state.value > 0)
    .map((state) => {
      const start = chartEnd
      chartEnd += (state.value / Math.max(declarations.length, 1)) * 100
      return `${state.color} ${start}% ${chartEnd}%`
    })
  const chartBackground = declarations.length > 0
    ? `conic-gradient(${chartStops.join(', ')})`
    : '#e9edf3'
  const completionRate = declarations.length > 0
    ? Math.round(((presented + approved) / declarations.length) * 100)
    : 0

  return (
    <div className="dashboard-insights">
      <section className="panel">
        <PanelHeader title="Actividad general" subtitle="Comprobantes y declaraciones por período" />
        <div className="dashboard-chart-legend">
          <span><i className="legend-dot voucher-dot" />Comprobantes <b>{vouchers.length}</b></span>
          <span><i className="legend-dot declaration-dot" />Declaraciones <b>{declarations.length}</b></span>
        </div>
        {activity.length > 0 ? (
          <div className="activity-chart" role="img" aria-label="Actividad agrupada por período">
            {activity.map((item) => (
              <div className="activity-period" key={item.period}>
                <div className="activity-bars">
                  <span
                    className="activity-bar voucher-bar"
                    style={{ height: `${Math.max(item.vouchers > 0 ? 8 : 0, (item.vouchers / maximumActivity) * 112)}px` }}
                    title={`${item.vouchers} comprobantes`}
                  />
                  <span
                    className="activity-bar declaration-bar"
                    style={{ height: `${Math.max(item.declarations > 0 ? 8 : 0, (item.declarations / maximumActivity) * 112)}px` }}
                    title={`${item.declarations} declaraciones`}
                  />
                </div>
                <span className="activity-period-label">{item.period}</span>
              </div>
            ))}
          </div>
        ) : (
          <div className="empty-state">Aún no hay actividad por período para mostrar.</div>
        )}
      </section>
      <section className="panel">
        <PanelHeader title="Estado de declaraciones" subtitle={`${declarations.length} registros disponibles`} />
        <div className="declaration-chart-layout">
          <div className="declaration-donut" style={{ background: chartBackground }}>
            <div><strong>{completionRate}%</strong><span>aprobadas o presentadas</span></div>
          </div>
          <div className="declaration-legend">
            {declarationStates.map((state) => (
              <div key={state.label}>
                <i style={{ backgroundColor: state.color }} />
                <span>{state.label}</span>
                <strong>{state.value}</strong>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}
