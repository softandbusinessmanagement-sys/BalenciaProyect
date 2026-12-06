import { useEffect, useState } from 'react'
import {
  Building2,
  CalendarDays,
  ChevronRight,
  CircleHelp,
  FileCheck2,
  LayoutDashboard,
  LogOut,
  Search,
  Settings,
  ShieldCheck,
  Upload,
  Users,
} from 'lucide-react'
import './App.css'

type Company = {
  ruc: string
  name: string
  regime: string
  status: 'Al día' | 'Pendiente'
  operator: string
  due: string
  observations: number
}

const demoCompanies: Company[] = [
  { ruc: '20123456789', name: 'Comercial Andes SAC', regime: 'General', status: 'Al día', operator: 'María Torres', due: '15 Dic', observations: 2 },
  { ruc: '20567891234', name: 'Servicios del Norte EIRL', regime: 'MYPE', status: 'Pendiente', operator: 'Carlos Ruiz', due: '18 Dic', observations: 5 },
  { ruc: '20678912345', name: 'Grupo Pacífico SRL', regime: 'General', status: 'Al día', operator: 'María Torres', due: '20 Dic', observations: 1 },
]

function App() {
  const [companies, setCompanies] = useState<Company[]>(demoCompanies)
  const [search, setSearch] = useState('')

  useEffect(() => {
    fetch('/api/empresas')
      .then((response) => response.ok ? response.json() : Promise.reject())
      .then((data: Company[]) => setCompanies(data))
      .catch(() => setCompanies(demoCompanies))
  }, [])

  const visibleCompanies = companies.filter((company) =>
    `${company.name} ${company.ruc}`.toLowerCase().includes(search.toLowerCase()),
  )

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark"><ShieldCheck size={21} /></div>
          <div>
            <strong>Balancia</strong>
            <span>Supervisión contable</span>
          </div>
        </div>

        <nav className="main-nav" aria-label="Navegación principal">
          <a className="active" href="#resumen"><LayoutDashboard size={18} />Resumen</a>
          <a href="#empresas"><Building2 size={18} />Empresas</a>
          <a href="#comprobantes"><FileCheck2 size={18} />Comprobantes<span className="nav-count">8</span></a>
          <a href="#declaraciones"><CalendarDays size={18} />Declaraciones</a>
          <a href="#clientes"><Users size={18} />Clientes</a>
        </nav>

        <div className="sidebar-bottom">
          <a href="#ayuda"><CircleHelp size={18} />Ayuda</a>
          <a href="#configuracion"><Settings size={18} />Configuración</a>
          <div className="user-card">
            <div className="avatar">MT</div>
            <div><strong>María Torres</strong><span>Administrador</span></div>
            <LogOut size={17} />
          </div>
        </div>
      </aside>

      <main>
        <header className="topbar">
          <div className="search-box">
            <Search size={18} />
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar empresa o RUC..." />
            <kbd>⌘ K</kbd>
          </div>
          <button className="primary-button"><Upload size={17} />Importar datos</button>
        </header>

        <div className="content" id="resumen">
          <div className="page-heading">
            <div><span className="eyebrow">DICIEMBRE 2026</span><h1>Buenos días, María</h1></div>
            <button className="period-button">Mes actual <ChevronRight size={16} /></button>
          </div>

          <section className="metrics" aria-label="Indicadores principales">
            <article><div className="metric-icon blue"><Building2 size={20} /></div><div><span>Empresas activas</span><strong>12</strong><small>2 pendientes de asignar</small></div></article>
            <article><div className="metric-icon amber"><FileCheck2 size={20} /></div><div><span>Observaciones</span><strong>8</strong><small className="warning">3 requieren atención</small></div></article>
            <article><div className="metric-icon green"><CalendarDays size={20} /></div><div><span>Declaraciones</span><strong>5</strong><small>2 próximas a vencer</small></div></article>
            <article><div className="metric-icon violet"><ShieldCheck size={20} /></div><div><span>Aprobaciones</span><strong>3</strong><small>Pendientes de revisar</small></div></article>
          </section>

          <section className="panel" id="empresas">
            <div className="panel-header">
              <div><h2>Empresas asignadas</h2><p>Seguimiento de operaciones por empresa</p></div>
              <button className="secondary-button">Ver todas <ChevronRight size={16} /></button>
            </div>
            <div className="table-wrap">
              <table>
                <thead><tr><th>EMPRESA</th><th>RÉGIMEN</th><th>RESPONSABLE</th><th>PRÓXIMO VENCIMIENTO</th><th>ESTADO</th><th></th></tr></thead>
                <tbody>
                  {visibleCompanies.map((company) => (
                    <tr key={company.ruc}>
                      <td><div className="company"><div className="company-logo">{company.name.charAt(0)}</div><div><strong>{company.name}</strong><span>RUC {company.ruc}</span></div></div></td>
                      <td>{company.regime}</td>
                      <td>{company.operator}</td>
                      <td>{company.due}</td>
                      <td><span className={`status ${company.status === 'Al día' ? 'ok' : 'pending'}`}>{company.status}</span>{company.observations > 0 && <span className="observations">{company.observations} obs.</span>}</td>
                      <td><button className="row-action" aria-label={`Abrir ${company.name}`}><ChevronRight size={18} /></button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <div className="bottom-grid">
            <section className="panel calendar-card">
              <div className="panel-header"><div><h2>Próximos vencimientos</h2><p>Calendario tributario</p></div></div>
              <div className="deadline"><span className="date"><b>15</b>DIC</span><div><strong>PDT IGV - Renta</strong><span>Comercial Andes SAC</span></div><span className="days">9 días</span></div>
              <div className="deadline"><span className="date"><b>18</b>DIC</span><div><strong>Declaración mensual</strong><span>Servicios del Norte EIRL</span></div><span className="days urgent">12 días</span></div>
            </section>
            <section className="panel activity-card">
              <div className="panel-header"><div><h2>Actividad reciente</h2><p>Acciones del estudio</p></div></div>
              <div className="activity"><span className="activity-dot green-dot"></span><div><strong>María aprobó una declaración</strong><span>Comercial Andes · Hace 18 min</span></div></div>
              <div className="activity"><span className="activity-dot blue-dot"></span><div><strong>Carlos resolvió una observación</strong><span>Servicios del Norte · Hace 1 h</span></div></div>
            </section>
          </div>
        </div>
      </main>
    </div>
  )
}

export default App
