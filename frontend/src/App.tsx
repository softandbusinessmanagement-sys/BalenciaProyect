import { useEffect, useMemo, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import {
  Activity,
  Building2,
  CalendarDays,
  ChevronRight,
  FileCheck2,
  LayoutDashboard,
  LogOut,
  Search,
  ShieldCheck,
  Sparkles,
  Upload,
} from 'lucide-react'
import {
  ApiError,
  askAssistant,
  getAuditEvents,
  getCompanies,
  getCurrentUser,
  getDashboardSummary,
  getDeclarations,
  getVouchers,
  importCsv,
  signIn,
  signOut,
} from './api'
import type {
  AssistantResponse,
  AuditEvent,
  Company,
  DashboardSummary,
  Declaration,
  SessionUser,
  Voucher,
} from './api'
import './App.css'

type ViewId = 'resumen' | 'empresas' | 'comprobantes' | 'declaraciones' | 'auditoria' | 'asistente'

const viewLabels: Record<ViewId, string> = {
  resumen: 'Resumen',
  empresas: 'Empresas',
  comprobantes: 'Comprobantes',
  declaraciones: 'Declaraciones',
  auditoria: 'Auditoría',
  asistente: 'Asistente IA',
}

const viewIcons = {
  resumen: LayoutDashboard,
  empresas: Building2,
  comprobantes: FileCheck2,
  declaraciones: CalendarDays,
  auditoria: Activity,
  asistente: Sparkles,
}

function LoginScreen({
  onLogin,
  busy,
  error,
}: {
  onLogin: (username: string, password: string) => Promise<void>
  busy: boolean
  error: string
}) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    await onLogin(username, password)
  }

  return (
    <main className="login-screen">
      <section className="login-card">
        <div className="brand-mark login-mark"><ShieldCheck size={23} /></div>
        <span className="eyebrow">PLATAFORMA CONTABLE</span>
        <h1>Bienvenido a Balancia</h1>
        <p>Inicia sesión con la cuenta habilitada por el administrador del estudio.</p>
        <form className="login-form" onSubmit={(event) => void submit(event)}>
          <label htmlFor="username">Usuario</label>
          <input
            id="username"
            autoComplete="username"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            required
          />
          <label htmlFor="password">Contraseña</label>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="primary-button login-submit" type="submit" disabled={busy}>
            {busy ? 'Ingresando…' : 'Iniciar sesión'}
          </button>
        </form>
        <div className="login-note"><ShieldCheck size={15} /> Conexión protegida y acceso por permisos</div>
      </section>
    </main>
  )
}

function App() {
  const [authState, setAuthState] = useState<'checking' | 'anonymous' | 'signed-in'>('checking')
  const [user, setUser] = useState<SessionUser | null>(null)
  const [loginBusy, setLoginBusy] = useState(false)
  const [loginError, setLoginError] = useState('')
  const [view, setView] = useState<ViewId>('resumen')
  const [search, setSearch] = useState('')
  const [companies, setCompanies] = useState<Company[]>([])
  const [summary, setSummary] = useState<DashboardSummary | null>(null)
  const [vouchers, setVouchers] = useState<Voucher[]>([])
  const [declarations, setDeclarations] = useState<Declaration[]>([])
  const [auditEvents, setAuditEvents] = useState<AuditEvent[]>([])
  const [loadedUser, setLoadedUser] = useState<SessionUser | null>(null)
  const [pageError, setPageError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const [selectedCompany, setSelectedCompany] = useState('')
  const [importFile, setImportFile] = useState<File | null>(null)
  const [importBusy, setImportBusy] = useState(false)
  const [importMessage, setImportMessage] = useState('')
  const [assistantCompany, setAssistantCompany] = useState('')
  const [assistantPeriod, setAssistantPeriod] = useState('')
  const [assistantQuestion, setAssistantQuestion] = useState('')
  const [assistantResult, setAssistantResult] = useState<AssistantResponse | null>(null)
  const [assistantError, setAssistantError] = useState('')
  const [assistantBusy, setAssistantBusy] = useState(false)

  useEffect(() => {
    let active = true
    getCurrentUser()
      .then((currentUser) => {
        if (!active) return
        setUser(currentUser)
        setAuthState('signed-in')
      })
      .catch((error: unknown) => {
        if (!active) return
        if (error instanceof ApiError && error.status === 401) {
          setAuthState('anonymous')
          return
        }
        setLoginError(error instanceof Error ? error.message : 'No se pudo comprobar la sesión.')
        setAuthState('anonymous')
      })
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (authState !== 'signed-in' || !user) return
    let active = true

    const loadCoreData = async () => {
      const companyData = await getCompanies()
      if (!active) return
      setCompanies(companyData)
      setSelectedCompany((current) => current || companyData[0]?.ruc || '')
      setAssistantCompany((current) => current || companyData[0]?.ruc || '')

      if (user.role === 'ADMIN') {
        const [dashboard, voucherData, declarationData] = await Promise.all([
          getDashboardSummary(),
          getVouchers(),
          getDeclarations(),
        ])
        if (!active) return
        setSummary(dashboard)
        setVouchers(voucherData)
        setDeclarations(declarationData)
      } else if (user.role === 'OPERATOR') {
        const [voucherData, declarationData] = await Promise.all([
          getVouchers(),
          getDeclarations(),
        ])
        if (!active) return
        setVouchers(voucherData)
        setDeclarations(declarationData)
      }
    }

    loadCoreData()
      .catch((error: unknown) => {
        if (!active) return
        if (error instanceof ApiError && error.status === 401) {
          setUser(null)
          setAuthState('anonymous')
          setLoginError('La sesión venció. Inicia sesión nuevamente.')
        } else {
          setPageError(error instanceof Error ? error.message : 'No se pudieron cargar los datos.')
        }
      })
      .finally(() => {
        if (active) setLoadedUser(user)
      })
    return () => { active = false }
  }, [authState, user, refreshKey])

  useEffect(() => {
    if (authState !== 'signed-in' || !user) return
    if (view !== 'auditoria' || user.role === 'CLIENT') return
    let active = true
    getAuditEvents()
      .then((events) => { if (active) setAuditEvents(events) })
      .catch((error: unknown) => {
        if (active) setPageError(error instanceof Error ? error.message : 'No se pudo cargar la auditoría.')
      })
    return () => { active = false }
  }, [authState, user, view, refreshKey])

  const visibleCompanies = useMemo(() => companies.filter((company) =>
    `${company.name} ${company.ruc}`.toLowerCase().includes(search.toLowerCase()),
  ), [companies, search])

  const internalRole = user?.role === 'ADMIN' || user?.role === 'OPERATOR'
  const navigation: ViewId[] = user?.role === 'CLIENT'
    ? ['resumen', 'empresas']
    : user?.role === 'ADMIN'
      ? ['resumen', 'empresas', 'comprobantes', 'declaraciones', 'auditoria', 'asistente']
      : ['resumen', 'empresas', 'comprobantes', 'declaraciones', 'asistente']

  async function handleLogin(username: string, password: string) {
    setLoginBusy(true)
    setLoginError('')
    try {
      const currentUser = await signIn(username, password)
      setUser(currentUser)
      setAuthState('signed-in')
      setView('resumen')
    } catch (error) {
      setLoginError(error instanceof Error ? error.message : 'No se pudo iniciar sesión.')
    } finally {
      setLoginBusy(false)
    }
  }

  async function handleLogout() {
    try {
      await signOut()
      setUser(null)
      setLoadedUser(null)
      setAuthState('anonymous')
      setCompanies([])
      setSummary(null)
      setVouchers([])
      setDeclarations([])
      setAuditEvents([])
      setAssistantResult(null)
      setAssistantError('')
      setLoginError('')
    } catch (error) {
      setPageError(error instanceof Error ? error.message : 'No se pudo cerrar la sesión.')
    }
  }

  async function handleImport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selectedCompany || !importFile) {
      setImportMessage('Selecciona una empresa y un archivo CSV.')
      return
    }
    setImportBusy(true)
    setImportMessage('')
    try {
      const result = await importCsv(selectedCompany, importFile)
      setImportMessage(
        `Importación ${result.status.toLowerCase()}: ${result.inserted} agregados, ${result.skipped} duplicados y ${result.rejected} rechazados.`,
      )
      setImportFile(null)
      setRefreshKey((key) => key + 1)
    } catch (error) {
      setImportMessage(error instanceof Error ? error.message : 'No se pudo importar el archivo.')
    } finally {
      setImportBusy(false)
    }
  }

  async function handleAskAssistant(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!assistantCompany || !assistantQuestion.trim()) {
      setAssistantError('Selecciona una empresa y escribe una pregunta.')
      return
    }
    setAssistantBusy(true)
    setAssistantError('')
    setAssistantResult(null)
    try {
      const result = await askAssistant(assistantCompany, assistantPeriod, assistantQuestion.trim())
      setAssistantResult(result)
    } catch (error) {
      setAssistantError(error instanceof Error ? error.message : 'No se pudo consultar Gemini.')
    } finally {
      setAssistantBusy(false)
    }
  }

  if (authState === 'checking') {
    return <main className="login-screen"><p className="loading-message">Comprobando sesión…</p></main>
  }

  if (authState === 'anonymous' || !user) {
    return <LoginScreen onLogin={handleLogin} busy={loginBusy} error={loginError} />
  }

  const pendingDeclarations = declarations.filter((declaration) =>
    ['BORRADOR', 'PENDIENTE_APROBACION', 'OBSERVADA'].includes(declaration.status),
  ).length
  const findingCount = vouchers.reduce((count, voucher) => count + voucher.findings.length, 0)
  const displayName = user.username.replace(/[._-]+/g, ' ')
  const loadingData = loadedUser !== user

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark"><ShieldCheck size={21} /></div>
          <div><strong>Balancia</strong><span>Supervisión contable</span></div>
        </div>
        <nav className="main-nav" aria-label="Navegación principal">
          {navigation.map((item) => {
            const Icon = viewIcons[item]
            return (
              <a
                key={item}
                href={`#${item}`}
                className={view === item ? 'active' : ''}
                aria-current={view === item ? 'page' : undefined}
                onClick={(event) => {
                  event.preventDefault()
                  setPageError('')
                  setView(item)
                }}
              >
                <Icon size={18} />{viewLabels[item]}
              </a>
            )
          })}
        </nav>
        <div className="sidebar-bottom">
          <div className="user-card">
            <div className="avatar">{user.username.slice(0, 2).toUpperCase()}</div>
            <div><strong>{displayName}</strong><span>{user.role}</span></div>
            <button type="button" className="logout-button" onClick={() => void handleLogout()} aria-label="Cerrar sesión">
              <LogOut size={17} />
            </button>
          </div>
        </div>
      </aside>

      <main>
        <header className="topbar">
          <div className="search-box">
            <Search size={18} />
            <input
              aria-label="Buscar empresa o RUC"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar empresa o RUC..."
            />
          </div>
          <div className="topbar-user">
            <span className="role-pill">{user.role}</span>
            <button type="button" className="mobile-logout" onClick={() => void handleLogout()} aria-label="Cerrar sesión">
              <LogOut size={18} />
            </button>
          </div>
        </header>

        <div className="content">
          <div className="page-heading">
            <div>
              <span className="eyebrow">{viewLabels[view].toUpperCase()}</span>
              <h1>{view === 'resumen' ? `Bienvenido, ${displayName}` : viewLabels[view]}</h1>
            </div>
            {view === 'empresas' && <span className="period-button">{companies.length} empresas</span>}
          </div>

          {pageError && <div className="notice error-notice" role="alert">{pageError}</div>}
          {loadingData && <div className="notice">Cargando información de tu cuenta…</div>}

          {!loadingData && view === 'resumen' && (
            <>
              <section className="metrics" aria-label="Indicadores principales">
                <Metric icon={<Building2 size={20} />} color="blue" label="Empresas accesibles"
                  value={user.role === 'ADMIN' ? summary?.empresasActivas ?? 0 : companies.length}
                  note={user.role === 'CLIENT' ? 'Vinculadas a tu cuenta' : 'Según tus permisos'} />
                {user.role !== 'CLIENT' && (
                  <>
                    <Metric icon={<FileCheck2 size={20} />} color="amber" label="Observaciones"
                      value={user.role === 'ADMIN' ? summary?.observaciones ?? 0 : findingCount}
                      note="Hallazgos registrados" />
                    <Metric icon={<CalendarDays size={20} />} color="green" label="Declaraciones pendientes"
                      value={user.role === 'ADMIN' ? summary?.declaracionesPendientes ?? 0 : pendingDeclarations}
                      note="Borrador, revisión u observada" />
                    {user.role === 'ADMIN' && (
                      <Metric icon={<ShieldCheck size={20} />} color="violet" label="Aprobaciones pendientes"
                        value={summary?.aprobacionesPendientes ?? 0} note="Revisión administrativa" />
                    )}
                  </>
                )}
              </section>
              <section className="panel">
                <PanelHeader title={user.role === 'CLIENT' ? 'Tu empresa' : 'Empresas accesibles'}
                  subtitle="Información consultada desde el backend" action={() => setView('empresas')} />
                <CompanyTable companies={companies.slice(0, 5)} />
              </section>
            </>
          )}

          {!loadingData && view === 'empresas' && (
            <section className="panel">
              <PanelHeader title="Empresas" subtitle="Empresas autorizadas para esta cuenta" />
              <CompanyTable companies={visibleCompanies} />
            </section>
          )}

          {!loadingData && view === 'comprobantes' && internalRole && (
            <section className="panel">
              <PanelHeader title="Comprobantes" subtitle="Registros importados y validados por el sistema" />
              {user.role === 'OPERATOR' && (
                <form className="import-form" onSubmit={(event) => void handleImport(event)}>
                  <label>
                    Empresa
                    <select value={selectedCompany} onChange={(event) => setSelectedCompany(event.target.value)} required>
                      {companies.map((company) => <option key={company.ruc} value={company.ruc}>{company.name} · {company.ruc}</option>)}
                    </select>
                  </label>
                  <label>
                    Archivo CSV
                    <input type="file" accept=".csv,text/csv" onChange={(event) => setImportFile(event.target.files?.[0] ?? null)} />
                  </label>
                  <button className="primary-button" type="submit" disabled={importBusy || !companies.length}>
                    <Upload size={16} />{importBusy ? 'Importando…' : 'Importar CSV'}
                  </button>
                  {importMessage && <p className="import-result" role="status">{importMessage}</p>}
                </form>
              )}
              <VoucherTable vouchers={vouchers} />
            </section>
          )}

          {!loadingData && view === 'declaraciones' && internalRole && (
            <section className="panel">
              <PanelHeader title="Declaraciones" subtitle="Borradores, revisiones y aprobaciones registradas" />
              <DeclarationTable declarations={declarations} companies={companies} />
            </section>
          )}

          {!loadingData && view === 'auditoria' && internalRole && (
            <section className="panel">
              <PanelHeader title="Auditoría" subtitle="Actividad registrada por el backend" />
              <AuditTable events={auditEvents} />
            </section>
          )}

          {!loadingData && view === 'asistente' && internalRole && (
            <section className="panel assistant-panel">
              <PanelHeader title="Asistente contable" subtitle="Consulta bajo demanda con Gemini y contexto mínimo" />
              <form className="assistant-form" onSubmit={(event) => void handleAskAssistant(event)}>
                <div className="assistant-fields">
                  <label>
                    Empresa
                    <select
                      value={assistantCompany}
                      onChange={(event) => {
                        setAssistantCompany(event.target.value)
                        setAssistantResult(null)
                      }}
                      required
                    >
                      {companies.map((company) => (
                        <option key={company.ruc} value={company.ruc}>{company.name} · {company.ruc}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Período (opcional)
                    <input
                      value={assistantPeriod}
                      onChange={(event) => {
                        setAssistantPeriod(event.target.value)
                        setAssistantResult(null)
                      }}
                      placeholder="AAAA-MM"
                      pattern="[0-9]{4}-(0[1-9]|1[0-2])"
                    />
                  </label>
                </div>
                <label>
                  ¿Qué quieres revisar?
                  <textarea
                    value={assistantQuestion}
                    onChange={(event) => setAssistantQuestion(event.target.value)}
                    maxLength={1200}
                    rows={4}
                    placeholder="Por ejemplo: explica las observaciones registradas para este período."
                    required
                  />
                </label>
                <p className="assistant-privacy">
                  Al enviar, se comparte con Gemini tu pregunta y hasta 10 comprobantes resumidos de la empresa seleccionada.
                  No se envían archivos originales ni se modifica información contable.
                </p>
                <button className="primary-button" type="submit" disabled={assistantBusy || !companies.length}>
                  <Sparkles size={16} />{assistantBusy ? 'Consultando…' : 'Consultar a Gemini'}
                </button>
                {assistantError && <p className="form-error" role="alert">{assistantError}</p>}
              </form>
              {assistantResult && (
                <div className="assistant-answer">
                  <div className="assistant-answer-heading">
                    <strong>Respuesta orientativa</strong><span>{assistantResult.model}</span>
                  </div>
                  <p>{assistantResult.answer}</p>
                  <small>{assistantResult.contextNotice} Requiere revisión humana.</small>
                </div>
              )}
            </section>
          )}
        </div>
      </main>
    </div>
  )
}

function Metric({
  icon,
  color,
  label,
  value,
  note,
}: {
  icon: ReactNode
  color: string
  label: string
  value: number
  note: string
}) {
  return (
    <article>
      <div className={`metric-icon ${color}`}>{icon}</div>
      <div><span>{label}</span><strong>{value}</strong><small>{note}</small></div>
    </article>
  )
}

function PanelHeader({
  title,
  subtitle,
  action,
}: {
  title: string
  subtitle: string
  action?: () => void
}) {
  return (
    <div className="panel-header">
      <div><h2>{title}</h2><p>{subtitle}</p></div>
      {action && <button className="secondary-button" type="button" onClick={action}>Ver todas <ChevronRight size={16} /></button>}
    </div>
  )
}

function CompanyTable({ companies }: { companies: Company[] }) {
  if (!companies.length) return <EmptyState>Tu cuenta todavía no tiene empresas asignadas.</EmptyState>
  return (
    <div className="table-wrap">
      <table>
        <thead><tr><th>EMPRESA</th><th>RÉGIMEN</th><th>RESPONSABLE</th><th>VENCIMIENTO</th><th>ESTADO</th></tr></thead>
        <tbody>
          {companies.map((company) => (
            <tr key={company.ruc}>
              <td><div className="company"><div className="company-logo">{company.name.charAt(0)}</div><div><strong>{company.name}</strong><span>RUC {company.ruc}</span></div></div></td>
              <td>{company.regime}</td>
              <td>{company.operator || '—'}</td>
              <td>{company.due || '—'}</td>
              <td>{company.status ? <span className={`status ${company.status === 'Al día' ? 'ok' : 'pending'}`}>{company.status}</span> : '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function VoucherTable({ vouchers }: { vouchers: Voucher[] }) {
  if (!vouchers.length) return <EmptyState>No hay comprobantes para mostrar.</EmptyState>
  return (
    <div className="table-wrap">
      <table>
        <thead><tr><th>DOCUMENTO</th><th>EMPRESA</th><th>PERÍODO</th><th>FECHA</th><th>TOTAL</th><th>VALIDACIÓN</th></tr></thead>
        <tbody>
          {vouchers.map((voucher) => (
            <tr key={voucher.id}>
              <td><strong>{voucher.documentType} {voucher.series}-{voucher.documentNumber}</strong><span className="cell-subtitle">RUC contraparte {voucher.counterpartyRuc}</span></td>
              <td>{voucher.companyRuc}</td><td>{voucher.period}</td><td>{voucher.issueDate}</td>
              <td>{new Intl.NumberFormat('es-PE', { style: 'currency', currency: voucher.currency }).format(voucher.total)}</td>
              <td><span className={`status ${voucher.findings.length ? 'pending' : 'ok'}`}>{voucher.validationMeaning || voucher.validationStatus}</span></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function DeclarationTable({ declarations, companies }: { declarations: Declaration[]; companies: Company[] }) {
  const companyNames = new Map(companies.map((company) => [company.ruc, company.name]))
  if (!declarations.length) return <EmptyState>No hay declaraciones registradas.</EmptyState>
  return (
    <div className="table-wrap">
      <table>
        <thead><tr><th>EMPRESA</th><th>PERÍODO</th><th>TIPO</th><th>ESTADO</th><th>PREPARADA POR</th><th>ACTUALIZADA</th></tr></thead>
        <tbody>
          {declarations.map((declaration) => (
            <tr key={declaration.id}>
              <td>{companyNames.get(declaration.companyRuc) || declaration.companyRuc}</td>
              <td>{declaration.period}</td><td>{declaration.declarationType}</td>
              <td><span className={`status ${declaration.status === 'APROBADA' || declaration.status === 'PRESENTADA' ? 'ok' : 'pending'}`}>{declaration.status}</span></td>
              <td>{declaration.preparedBy}</td><td>{new Date(declaration.updatedAt).toLocaleString('es-PE')}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function AuditTable({ events }: { events: AuditEvent[] }) {
  if (!events.length) return <EmptyState>No hay eventos de auditoría para mostrar.</EmptyState>
  return (
    <div className="table-wrap">
      <table>
        <thead><tr><th>FECHA</th><th>USUARIO</th><th>EMPRESA</th><th>ENTIDAD</th><th>OPERACIÓN</th></tr></thead>
        <tbody>
          {events.map((event) => (
            <tr key={event.id}>
              <td>{new Date(event.occurredAt).toLocaleString('es-PE')}</td>
              <td>{event.actor}</td><td>{event.companyRuc || '—'}</td>
              <td>{event.entityType} {event.entityId}</td><td>{event.operation}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function EmptyState({ children }: { children: ReactNode }) {
  return <div className="empty-state">{children}</div>
}

export default App
