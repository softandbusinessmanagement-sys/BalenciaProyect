import type { Company } from '../api'
import { statusTone } from '../lib/format'

export function CompanyTable({ companies }: { companies: Company[] }) {
  if (!companies.length) return <div className="empty-state">No hay empresas asignadas para este filtro.</div>
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Empresa y RUC</th>
            <th>Régimen</th>
            <th>Operador asignado</th>
            <th>Cronograma</th>
            <th>Estado</th>
          </tr>
        </thead>
        <tbody>
          {companies.map((company) => (
            <tr key={company.ruc}>
              <td>
                <div className="company">
                  <div className="company-logo">{company.name.charAt(0)}</div>
                  <div>
                    <strong>{company.name}</strong>
                    <span className="mono-text">RUC {company.ruc}</span>
                  </div>
                </div>
              </td>
              <td>{company.regime}</td>
              <td>{company.operator || ' Acceso restringido '}</td>
              <td>{company.due || '—'}</td>
              <td>
                {company.status ? (
                    <span className={`status ${statusTone(company.status)}`}>
                    {company.status}
                  </span>
                ) : (
                  <span className="status ok">Vinculada</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
