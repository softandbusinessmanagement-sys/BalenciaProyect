import { useMemo, useState } from 'react'
import { Download, FileCheck2, FileText, ShieldCheck } from 'lucide-react'
import { getDeclarationReportUrl, getVoucherReportUrl } from '../api'
import type { Company, Declaration, Voucher } from '../api'
import { collectPeriods } from '../lib/periods'
import { PanelHeader } from './PanelHeader'

type Props = {
  companies: Company[]
  vouchers: Voucher[]
  declarations: Declaration[]
}

export function ReportesView({ companies, vouchers, declarations }: Props) {
  const [companyFilter, setCompanyFilter] = useState('')
  const [periodFilter, setPeriodFilter] = useState('')

  const periods = useMemo(
    () => collectPeriods(
      vouchers.map((voucher) => voucher.period),
      declarations.map((declaration) => declaration.period),
    ),
    [vouchers, declarations],
  )

  const filteredVouchers = useMemo(
    () => vouchers.filter((voucher) => {
      if (companyFilter && voucher.companyRuc !== companyFilter) return false
      if (periodFilter && voucher.period !== periodFilter) return false
      return true
    }),
    [vouchers, companyFilter, periodFilter],
  )

  const filteredDeclarations = useMemo(
    () => declarations.filter((declaration) => !companyFilter || declaration.companyRuc === companyFilter),
    [declarations, companyFilter],
  )

  const companyNames = useMemo(
    () => new Map(companies.map((company) => [company.ruc, company.name])),
    [companies],
  )

  return (
    <div className="stack-gap">
      <section className="panel">
        <PanelHeader
          title="Reportes del estudio"
          subtitle="Exporta la información autorizada de tu alcance en CSV compatible con Excel. Cada descarga queda auditada."
        />

        <div className="filter-bar report-filters">
          <label>
            Empresa
            <select
              value={companyFilter}
              onChange={(event) => setCompanyFilter(event.target.value)}
            >
              <option value="">Todas las empresas autorizadas</option>
              {companies.map((company) => (
                <option key={company.ruc} value={company.ruc}>{company.name}</option>
              ))}
            </select>
          </label>
          <label>
            Período de comprobantes
            <select
              value={periodFilter}
              onChange={(event) => setPeriodFilter(event.target.value)}
            >
              <option value="">Todos los períodos</option>
              {periods.map((period) => (
                <option key={period} value={period}>{period}</option>
              ))}
            </select>
          </label>
          {(companyFilter || periodFilter) && (
            <button
              type="button"
              className="link-action"
              onClick={() => { setCompanyFilter(''); setPeriodFilter('') }}
            >
              Limpiar filtros
            </button>
          )}
        </div>

        <div className="report-grid">
          <article className="report-card">
            <span className="report-icon blue"><FileCheck2 size={20} /></span>
            <div>
              <h3>Comprobantes registrados</h3>
              <p>
                {filteredVouchers.length} comprobante(s) de
                {' '}{companyFilter ? companyNames.get(companyFilter) ?? companyFilter : 'todas las empresas'}
                {periodFilter ? ` en ${periodFilter}` : ''}.
              </p>
              <small>Incluye importes, estado de validación, lote y trazabilidad de origen.</small>
            </div>
            <a
              className="primary-button link-button"
              href={getVoucherReportUrl({
                empresaRuc: companyFilter || undefined,
                periodo: periodFilter || undefined,
              })}
              download
            >
              <Download size={15} /> Descargar CSV
            </a>
          </article>

          <article className="report-card">
            <span className="report-icon violet"><FileText size={20} /></span>
            <div>
              <h3>Declaraciones</h3>
              <p>
                {filteredDeclarations.length} expediente(s) de
                {' '}{companyFilter ? companyNames.get(companyFilter) ?? companyFilter : 'todas las empresas'}.
              </p>
              <small>Incluye estado, versión actual, preparador y fechas de actualización.</small>
            </div>
            <a
              className="primary-button link-button"
              href={getDeclarationReportUrl(companyFilter || undefined)}
              download
            >
              <Download size={15} /> Descargar CSV
            </a>
          </article>
        </div>

        <div className="report-footnote">
          <ShieldCheck size={15} />
          <span>
            Los reportes respetan el aislamiento por empresa y rol. Un operador solo exporta las empresas
            asignadas; el administrador, toda la cartera del estudio.
          </span>
        </div>
      </section>
    </div>
  )
}
