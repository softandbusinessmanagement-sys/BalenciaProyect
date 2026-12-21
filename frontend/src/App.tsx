import { useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import {
  Activity,
  AlertTriangle,
  Bell,
  Building2,
  CalendarDays,
  ChevronRight,
  ContactRound,
  FileCheck2,
  FileDown,
  Files,
  LayoutDashboard,
  LogOut,
  MessageSquareText,
  ReceiptText,
  Scale,
  Search,
  ShieldCheck,
  Settings,
  ShoppingCart,
  Sparkles,
  Users,
} from 'lucide-react'
import {
  ApiError,
  askAssistant,
  getCompanies,
  getCurrentUser,
  getDashboardSummary,
  getDeclarations,
  getDemoInfo,
  getVouchers,
  signIn,
  signOut,
} from './api'
import LandingPage from './LandingPage'
import type {
  AssistantResponse,
  Company,
  DashboardSummary,
  Declaration,
  DemoAccountInfo,
  SessionUser,
  UserRole,
  Voucher,
} from './api'
import { AdminStudioView } from './components/AdminStudioView'
import { AuditView } from './components/AuditView'
import { DeclarationsView } from './components/DeclarationsView'
import { PortalView } from './components/PortalView'
import { VouchersView } from './components/VouchersView'
import './App.css'

type ViewId =
  | 'resumen'
  | 'empresas'
  | 'compras'
  | 'ventas'
  | 'comprobantes'
  | 'declaraciones'
  | 'calendario'
  | 'reportes'
  | 'usuarios'
  | 'clientes'
  | 'asignaciones'
  | 'auditoria'
  | 'asistente'
  | 'alertas'
  | 'documentos'
  | 'solicitudes'
  | 'configuracion'

const viewLabels: Record<ViewId, string> = {
  resumen: 'Resumen',
  empresas: 'Empresas',
  compras: 'Compras',
  ventas: 'Ventas',
  comprobantes: 'Comprobantes',
  declaraciones: 'Declaraciones',
  usuarios: 'Usuarios',
  clientes: 'Clientes',
  asignaciones: 'Asignaciones',
  auditoria: 'Auditoría y trazabilidad',
  calendario: 'Calendario tributario',
  reportes: 'Reportes',
  asistente: 'Asistente IA',
  alertas: 'Alertas de trabajo',
  documentos: 'Documentos',
  solicitudes: 'Solicitudes',
  configuracion: 'Configuración',
}

const viewIcons = {
  resumen: LayoutDashboard,
  empresas: Building2,
  compras: ShoppingCart,
  ventas: ReceiptText,
  comprobantes: FileCheck2,
  declaraciones: CalendarDays,
  usuarios: Users,
  clientes: ContactRound,
  asignaciones: ContactRound,
  auditoria: Activity,
  calendario: CalendarDays,
  reportes: FileDown,
  asistente: Sparkles,
  alertas: Bell,
  documentos: Files,
  solicitudes: MessageSquareText,
  configuracion: Settings,
}

const unavailableViews = new Set<ViewId>(['documentos', 'solicitudes', 'configuracion'])

function isUnavailableView(view: ViewId, role: UserRole): boolean {
  return unavailableViews.has(view)
    || ((view === 'calendario' || view === 'reportes') && role !== 'CLIENT')
}

function unavailableViewReason(view: ViewId): string {
  if (view === 'documentos') return 'La gestión y carga de documentos aún no cuenta con una API conectada.'
  if (view === 'solicitudes') return 'El servidor todavía no ofrece el flujo de solicitudes empresariales.'
  if (view === 'calendario') return 'El calendario interno requiere fechas de vencimiento verificadas por el servidor.'
  if (view === 'reportes') return 'Los reportes de estudio todavía no tienen un endpoint habilitado.'
  return 'La configuración del estudio todavía no se gestiona desde el servidor.'
}

const roleLabels: Record<UserRole, string> = {
  ADMIN: 'Administrador',
  OPERATOR: 'Operador contable',
  CLIENT: 'Cliente empresarial',
}

function LoginScreen({
  onLogin,
  onBack,
  busy,
  error,
  demoAccounts,
  portalRole,
}: {
  onLogin: (username: string, password: string) => Promise<void>
  onBack: () => void
  busy: boolean
  error: string
  demoAccounts: DemoAccountInfo[]
  portalRole: UserRole | null
}) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const passwordInputRef = useRef<HTMLInputElement | null>(null)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    await onLogin(username, password)
  }

  function pickDemoAccount(targetUsername: string) {
    setUsername(targetUsername)
    passwordInputRef.current?.focus()
  }

  return (
    <main className="login-screen">
      <div className={`login-layout ${demoAccounts.length ? 'with-demo' : ''}`}>
        <section className="login-card">
          <button className="login-back" type="button" onClick={onBack}>← Volver a BALANCIA</button>
          <div className="brand-mark login-mark"><Scale size={23} /></div>
          <span className="section-kicker">Plataforma de supervisión contable</span>
          <h1>{portalRole ? `Acceso · ${roleLabels[portalRole]}` : 'Bienvenido a Balancia'}</h1>
          <p>Inicia sesión con tu cuenta asignada. Tus permisos se verifican de forma segura; las acciones quedan registradas con responsable y sello temporal.</p>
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
              ref={passwordInputRef}
              id="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
            {error && <p className="form-error" role="alert">{error}</p>}
            <button className="primary-button login-submit" type="submit" disabled={busy}>
              {busy ? 'Verificando acceso…' : 'Iniciar sesión'}
            </button>
          </form>
          <div className="login-note"><ShieldCheck size={15} /> Sesiones protegidas con CSRF, BCrypt y alcance por empresa</div>
        </section>

        {demoAccounts.length > 0 && (
          <aside className="demo-picker-card" aria-label="Perfiles de demostración">
            <span className="badge-tag">Entorno de demostración activo</span>
            <h2>Perfiles listos para probar</h2>
            <p>
              Selecciona un perfil para completar el usuario automáticamente e ingresa la clave de demostración configurada.
            </p>
            <div className="demo-account-list">
              {demoAccounts.map((acc) => (
                <button
                  key={acc.username}
                  type="button"
                  className={`demo-account-btn ${username === acc.username ? 'is-selected' : ''}`}
                  onClick={() => pickDemoAccount(acc.username)}
                >
                  <div className="demo-account-head">
                    <strong>{acc.username}</strong>
                    <span className="badge-tag">{acc.role}</span>
                  </div>
                  <span>{acc.description}</span>
                </button>
              ))}
            </div>
          </aside>
        )}
      </div>
    </main>
  )
}

function App() {
  const [authState, setAuthState] = useState<'checking' | 'anonymous' | 'signed-in'>('checking')
  const [user, setUser] = useState<SessionUser | null>(null)
  const [demoAccounts, setDemoAccounts] = useState<DemoAccountInfo[]>([])
  const [loginBusy, setLoginBusy] = useState(false)
  const [loginError, setLoginError] = useState('')
  const [showLogin, setShowLogin] = useState(false)
  const [selectedPortal, setSelectedPortal] = useState<UserRole | null>(null)
  const [view, setView] = useState<ViewId>('resumen')
  const [search, setSearch] = useState('')
  const [companyStatusFilter, setCompanyStatusFilter] = useState('Todas')
  const [companies, setCompanies] = useState<Company[]>([])
  const [summary, setSummary] = useState<DashboardSummary | null>(null)
  const [vouchers, setVouchers] = useState<Voucher[]>([])
  const [declarations, setDeclarations] = useState<Declaration[]>([])
  const [loadedUser, setLoadedUser] = useState<SessionUser | null>(null)
  const [pageError, setPageError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)

  const [assistantCompany, setAssistantCompany] = useState('')
  const [assistantPeriod, setAssistantPeriod] = useState('2026-12')
  const [assistantQuestion, setAssistantQuestion] = useState('')
  const [assistantAskedQuestion, setAssistantAskedQuestion] = useState('')
  const [assistantResult, setAssistantResult] = useState<AssistantResponse | null>(null)
  const [assistantError, setAssistantError] = useState('')
  const [assistantBusy, setAssistantBusy] = useState(false)

  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [readNotifications, setReadNotifications] = useState<string[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('balancia_notificaciones_leidas') || '[]')
      return Array.isArray(saved) ? saved.filter((id) => typeof id === 'string') : []
    } catch {
      return []
    }
  })
  const [notificationAi, setNotificationAi] = useState<AssistantResponse | null>(null)
  const [notificationAiError, setNotificationAiError] = useState('')
  const [notificationAiBusy, setNotificationAiBusy] = useState(false)

  useEffect(() => {
    let active = true
    getDemoInfo()
      .then((info) => {
        if (active && info.demoMode) {
          setDemoAccounts(info.accounts)
        }
      })
      .catch(() => {
        // Optional endpoint; ignore if unreachable before login.
      })

    getCurrentUser()
      .then((currentUser) => {
        if (!active) return
        setUser(currentUser)
        setView(currentUser.role === 'OPERATOR' ? 'empresas' : 'resumen')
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

  const companyStatuses = useMemo(
    () => [...new Set(companies.map((company) => company.status).filter((status): status is string => Boolean(status)))].sort(),
    [companies],
  )

  const visibleCompanies = useMemo(
    () => companies.filter((company) => {
      const matchesSearch = `${company.name} ${company.ruc} ${company.regime}`.toLowerCase().includes(search.toLowerCase())
      const matchesStatus = companyStatusFilter === 'Todas' || company.status === companyStatusFilter
      return matchesSearch && matchesStatus
    }),
    [companies, companyStatusFilter, search],
  )

  const internalRole = user?.role === 'ADMIN' || user?.role === 'OPERATOR'
  const navigation: ViewId[] = user?.role === 'CLIENT'
    ? ['resumen', 'empresas', 'compras', 'ventas', 'declaraciones', 'calendario', 'reportes', 'documentos', 'solicitudes']
    : user?.role === 'ADMIN'
      ? ['resumen', 'empresas', 'usuarios', 'clientes', 'asignaciones', 'compras', 'ventas', 'declaraciones', 'calendario', 'reportes', 'asistente', 'alertas', 'auditoria', 'documentos', 'configuracion']
      : ['resumen', 'empresas', 'compras', 'ventas', 'documentos', 'declaraciones', 'calendario', 'alertas', 'asistente']

  function triggerRefresh() {
    setRefreshKey((k) => k + 1)
  }

  async function handleLogin(username: string, password: string) {
    setLoginBusy(true)
    setLoginError('')
    try {
      const currentUser = await signIn(username, password)
      if (selectedPortal && currentUser.role !== selectedPortal) {
        await signOut()
        setLoginError(`Esta cuenta pertenece al portal ${roleLabels[currentUser.role]}. Selecciona ese espacio para continuar.`)
        return
      }
      setUser(currentUser)
      setAuthState('signed-in')
      setView(currentUser.role === 'OPERATOR' ? 'empresas' : 'resumen')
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
      setAssistantResult(null)
      setAssistantError('')
      setCompanyStatusFilter('Todas')
      setLoginError('')
      setShowLogin(false)
      setSelectedPortal(null)
    } catch (error) {
      setPageError(error instanceof Error ? error.message : 'No se pudo cerrar la sesión.')
    }
  }

  async function handleAskAssistant(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!assistantCompany || !assistantQuestion.trim()) {
      setAssistantError('Selecciona una empresa y escribe una consulta.')
      return
    }
    setAssistantBusy(true)
    setAssistantError('')
    setAssistantAskedQuestion(assistantQuestion.trim())
    setAssistantResult(null)
    try {
      const result = await askAssistant(assistantCompany, assistantPeriod, assistantQuestion.trim())
      setAssistantResult(result)
    } catch (error) {
      setAssistantError(error instanceof Error ? error.message : 'No se pudo consultar a Gemini.')
    } finally {
      setAssistantBusy(false)
    }
  }

  if (authState === 'checking') {
    return <main className="login-screen"><div className="session-check"><span className="brand-mark"><Scale size={22} /></span><p className="loading-message">Comprobando sesión activa…</p></div></main>
  }

  if (authState === 'anonymous' || !user) {
    if (!showLogin) {
      return (
        <LandingPage
          error={loginError}
          onEnterPortal={(role) => {
            setSelectedPortal(role)
            setShowLogin(true)
            setLoginError('')
          }}
        />
      )
    }

    return (
      <LoginScreen
        onLogin={handleLogin}
        onBack={() => {
          setShowLogin(false)
          setSelectedPortal(null)
        }}
        busy={loginBusy}
        error={loginError}
        demoAccounts={demoAccounts}
        portalRole={selectedPortal}
      />
    )
  }

  const pendingDeclarations = declarations.filter((declaration) =>
    ['BORRADOR', 'PENDIENTE_APROBACION', 'OBSERVADA'].includes(declaration.status),
  ).length
  const unresolvedFindings = vouchers.reduce(
    (count, voucher) => count + voucher.findings.filter((f) => f.resolutions.length === 0).length,
    0,
  )
  const totalFindings = summary?.hallazgosTotales
    ?? vouchers.reduce((count, voucher) => count + voucher.findings.length, 0)
  const displayName = user.username.replace(/[._-]+/g, ' ')
  const loadingData = loadedUser !== user

  const notifications: Array<{ id: string; title: string; detail: string; tone: string; view: ViewId; icon: ReactNode }> = []
  if (unresolvedFindings > 0) {
    notifications.push({ id: `findings-${unresolvedFindings}`, title: 'Observaciones por revisar', detail: `${unresolvedFindings} hallazgo(s) sin decisión humana`, tone: 'amber', view: 'comprobantes', icon: <FileCheck2 size={16} /> })
  }
  if (pendingDeclarations > 0) {
    notifications.push({ id: `declarations-${pendingDeclarations}`, title: 'Declaraciones en curso', detail: `${pendingDeclarations} borrador(es), pendientes u observadas`, tone: 'blue', view: 'declaraciones', icon: <CalendarDays size={16} /> })
  }
  if (user.role === 'ADMIN' && (summary?.aprobacionesPendientes ?? 0) > 0) {
    notifications.push({ id: `approvals-${summary?.aprobacionesPendientes}`, title: 'Aprobaciones por decidir', detail: `${summary?.aprobacionesPendientes} versión(es) esperan doble control`, tone: 'violet', view: 'declaraciones', icon: <ShieldCheck size={16} /> })
  }
  const vouchersWithErrors = vouchers.filter((voucher) => voucher.validationStatus === 'CON_ERROR').length
  if (vouchersWithErrors > 0) {
    notifications.push({ id: `errors-${vouchersWithErrors}`, title: 'Comprobantes con error', detail: `${vouchersWithErrors} registro(s) con errores bloqueantes`, tone: 'red', view: 'comprobantes', icon: <AlertTriangle size={16} /> })
  }
  const unreadNotifications = notifications.filter((notice) => !readNotifications.includes(notice.id)).length

  function markNotificationsRead(ids: string[]) {
    const next = Array.from(new Set([...readNotifications, ...ids]))
    setReadNotifications(next)
    try {
      localStorage.setItem('balancia_notificaciones_leidas', JSON.stringify(next))
    } catch {
      // El estado sigue en memoria si el navegador no permite almacenar.
    }
  }

  async function explainNotifications() {
    if (!internalRole) return
    const company = assistantCompany || companies[0]?.ruc
    if (!company) {
      setNotificationAiError('Crea una empresa para consultar al asistente.')
      return
    }
    setNotificationAiBusy(true)
    setNotificationAiError('')
    setNotificationAi(null)
    try {
      const detail = notifications.map((notice) => `- ${notice.title}: ${notice.detail}`).join('\n') || '- Sin pendientes'
      const result = await askAssistant(
        company,
        assistantPeriod,
        `Estos son los pendientes internos del estudio en ${assistantPeriod}:\n${detail}\n\nResume qué requiere atención primero y qué evidencia conviene revisar. No determines deducibilidad, validez tributaria ni presentación de declaraciones.`,
      )
      setNotificationAi(result)
    } catch (error) {
      setNotificationAiError(error instanceof Error ? error.message : 'No se pudo consultar a Gemini.')
    } finally {
      setNotificationAiBusy(false)
    }
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark"><Scale size={21} /></div>
          <div><strong>Balancia</strong><span>{roleLabels[user.role]}</span></div>
        </div>
        <nav className="main-nav" aria-label="Navegación principal">
          {navigation.map((item) => {
            const Icon = viewIcons[item]
            if (isUnavailableView(item, user.role)) {
              return (
                <button
                  key={item}
                  type="button"
                  className="nav-unavailable"
                  disabled
                  title={unavailableViewReason(item)}
                  aria-label={`${viewLabels[item]}, próximamente`}
                >
                  <Icon size={18} />
                  <span>{viewLabels[item]}<small>Próximamente</small></span>
                </button>
              )
            }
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
                <Icon size={18} />
                <span>{viewLabels[item]}</span>
                {item === 'declaraciones' && user.role === 'ADMIN' && (summary?.aprobacionesPendientes ?? 0) > 0 && (
                  <b className="nav-count">{summary?.aprobacionesPendientes}</b>
                )}
              </a>
            )
          })}
        </nav>
        <div className="sidebar-bottom">
          <div className="user-card">
            <div className="avatar">{user.username.slice(0, 2).toUpperCase()}</div>
            <div><strong>{displayName}</strong><span>{user.role}</span></div>
            <button
              type="button"
              className="logout-button"
              onClick={() => void handleLogout()}
              aria-label="Cerrar sesión"
              title="Cerrar sesión"
            >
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
              placeholder="Buscar empresa, RUC o régimen…"
            />
          </div>
          <div className="topbar-user">
            <button
              type="button"
              className="notification-button"
              aria-label={`Notificaciones${unreadNotifications ? `: ${unreadNotifications} sin leer` : ''}`}
              aria-expanded={notificationsOpen}
              onClick={() => setNotificationsOpen((open) => !open)}
            >
              <Bell size={19} />
              {unreadNotifications > 0 && <b className="notification-badge">{unreadNotifications}</b>}
            </button>
            {notificationsOpen && (
              <>
                <button type="button" className="notification-backdrop" aria-label="Cerrar notificaciones" onClick={() => setNotificationsOpen(false)} />
                <section className="notification-popover" aria-label="Notificaciones">
                  <header className="notification-head">
                    <div><strong>Notificaciones</strong><small>{notifications.length} pendiente(s) del estudio</small></div>
                    <button type="button" className="notification-mark" onClick={() => markNotificationsRead(notifications.map((notice) => notice.id))}>
                      Marcar leídas
                    </button>
                  </header>
                  <div className="notification-list">
                    {notifications.length === 0 && <p className="notification-empty">Sin pendientes por ahora.</p>}
                    {notifications.map((notice) => (
                      <button
                        key={notice.id}
                        type="button"
                        className={`notification-item${readNotifications.includes(notice.id) ? ' is-read' : ''}`}
                        onClick={() => {
                          setPageError('')
                          setView(notice.view)
                          setNotificationsOpen(false)
                        }}
                      >
                        <span className={`notification-icon ${notice.tone}`}>{notice.icon}</span>
                        <span><strong>{notice.title}</strong><small>{notice.detail}</small></span>
                        <ChevronRight size={15} />
                      </button>
                    ))}
                  </div>
                  {internalRole && (
                    <div className="notification-ai">
                      <button
                        type="button"
                        className="notification-ai-button"
                        onClick={() => void explainNotifications()}
                        disabled={notificationAiBusy || companies.length === 0}
                      >
                        <Sparkles size={15} /> {notificationAiBusy ? 'Consultando a Gemini…' : 'Explicar pendientes con IA'}
                      </button>
                      {notificationAiError && <p className="form-error" role="alert">{notificationAiError}</p>}
                      {notificationAi && (
                        <div className="notification-ai-answer">
                          <p>{notificationAi.answer}</p>
                          <small>{notificationAi.contextNotice} Requiere revisión humana.</small>
                        </div>
                      )}
                    </div>
                  )}
                </section>
              </>
            )}
            <span className="role-pill">{displayName} · {roleLabels[user.role]}</span>
            <button
              type="button"
              className="mobile-logout"
              onClick={() => void handleLogout()}
              aria-label="Cerrar sesión"
            >
              <LogOut size={18} />
            </button>
          </div>
        </header>

        <div className="content">
          <div className="page-heading">
            <div>
              <span className="section-kicker">{viewLabels[view]}</span>
              <h1>
                {view === 'resumen'
                  ? user.role === 'CLIENT'
                    ? 'Portal empresarial del cliente'
                    : `Panel de supervisión, ${displayName}`
                  : view === 'empresas'
                    ? user.role === 'CLIENT'
                      ? 'Mi empresa'
                      : user.role === 'ADMIN'
                      ? 'Empresas del estudio'
                      : 'Mis empresas'
                    : viewLabels[view]}
              </h1>
            </div>
            {view === 'empresas' && user.role !== 'CLIENT' && <span className="period-button">{visibleCompanies.length} empresas</span>}
          </div>

          {pageError && <div className="notice error-notice" role="alert">{pageError}</div>}
          {loadingData && <div className="notice">Cargando información autorizada para tu sesión…</div>}

          {!loadingData && view === 'resumen' && user.role === 'CLIENT' && <PortalView />}

          {!loadingData && view === 'resumen' && user.role !== 'CLIENT' && (
            <div className="stack-gap">
              <section className="metrics" aria-label="Indicadores principales">
                <Metric
                  icon={<Building2 size={20} />}
                  color="blue"
                  label="Empresas bajo alcance"
                  value={user.role === 'ADMIN' ? summary?.empresasActivas ?? companies.length : companies.length}
                  note={user.role === 'ADMIN' ? 'Registradas en el estudio' : 'Asignadas a tu cuenta'}
                />
                <Metric
                  icon={<FileCheck2 size={20} />}
                  color="amber"
                  label="Hallazgos de validación"
                  value={totalFindings}
                  note={`${unresolvedFindings} pendientes de decisión humana`}
                />
                <Metric
                  icon={<CalendarDays size={20} />}
                  color="green"
                  label="Declaraciones en curso"
                  value={user.role === 'ADMIN' ? summary?.declaracionesPendientes ?? pendingDeclarations : pendingDeclarations}
                  note="Borrador, revisión u observadas"
                />
                <Metric
                  icon={<ShieldCheck size={20} />}
                  color="violet"
                  label={user.role === 'ADMIN' ? 'Aprobaciones por decidir' : 'Comprobantes procesados'}
                  value={user.role === 'ADMIN' ? summary?.aprobacionesPendientes ?? 0 : vouchers.length}
                  note={user.role === 'ADMIN' ? 'Doble control pendiente' : 'Con origen y SHA-256'}
                />
              </section>

              {user.role === 'ADMIN' ? (
                <>
                  <DashboardInsights vouchers={vouchers} declarations={declarations} />
                  <div className="dashboard-lower-grid">
                    <section className="panel">
                      <PanelHeader title="Alertas y pendientes" subtitle="Elementos que requieren seguimiento interno" />
                      <div className="dashboard-alert-list">
                        {unresolvedFindings > 0 && (
                          <button type="button" className="dashboard-alert-row" onClick={() => setView('comprobantes')}>
                            <span className="dashboard-alert-icon amber"><FileCheck2 size={17} /></span>
                            <span><strong>Observaciones por revisar</strong><small>{unresolvedFindings} pendientes de decisión humana</small></span>
                            <b className="status pending">{unresolvedFindings}</b>
                          </button>
                        )}
                        {pendingDeclarations > 0 && (
                          <button type="button" className="dashboard-alert-row" onClick={() => setView('declaraciones')}>
                            <span className="dashboard-alert-icon blue"><CalendarDays size={17} /></span>
                            <span><strong>Declaraciones en curso</strong><small>{pendingDeclarations} requieren seguimiento</small></span>
                            <b className="status pending">{pendingDeclarations}</b>
                          </button>
                        )}
                        {unresolvedFindings === 0 && pendingDeclarations === 0 && (
                          <div className="dashboard-clear"><ShieldCheck size={19} /><span>No hay pendientes de revisión registrados.</span></div>
                        )}
                      </div>
                    </section>
                    <section className="panel">
                      <PanelHeader
                        title="Empresas recientes"
                        subtitle="Cartera disponible para el estudio"
                        action={() => setView('empresas')}
                      />
                      <div className="dashboard-company-list">
                        {companies.slice(0, 4).map((company) => (
                          <button key={company.ruc} type="button" className="dashboard-company-row" onClick={() => setView('empresas')}>
                            <span className="company-logo">{company.name.charAt(0)}</span>
                            <span><strong>{company.name}</strong><small>RUC {company.ruc}</small></span>
                            <span className={`status ${companyStatusTone(company.status || 'Vinculada')}`}>{company.status || 'Vinculada'}</span>
                          </button>
                        ))}
                        {companies.length === 0 && <div className="empty-state">Todavía no hay empresas registradas.</div>}
                      </div>
                    </section>
                  </div>
                </>
              ) : (
                <>
                  <div className="quick-shortcuts">
                    <button type="button" className="shortcut-card" onClick={() => setView('comprobantes')}>
                      <div>
                        <strong>Revisar comprobantes y sustentar hallazgos</strong>
                        <span>{vouchers.length} comprobantes cargados · {unresolvedFindings} por resolver</span>
                      </div>
                      <ChevronRight size={18} />
                    </button>
                    <button type="button" className="shortcut-card" onClick={() => setView('declaraciones')}>
                      <div>
                        <strong>Ciclo de declaraciones con doble control</strong>
                        <span>{declarations.length} expedientes con versiones inmutables</span>
                      </div>
                      <ChevronRight size={18} />
                    </button>
                  </div>
                  <section className="panel">
                    <PanelHeader
                      title="Empresas bajo supervisión"
                      subtitle="Aislamiento estricto según rol y asignaciones vigentes"
                      action={() => setView('empresas')}
                    />
                    <CompanyTable companies={visibleCompanies.slice(0, 6)} />
                  </section>
                </>
              )}
            </div>
          )}

          {!loadingData && view === 'empresas' && user.role === 'CLIENT' && <PortalView section="empresa" />}

          {!loadingData && view === 'empresas' && user.role !== 'CLIENT' && (
            <div className="stack-gap">
              <section className="panel">
                <PanelHeader
                  title={user.role === 'OPERATOR' ? 'Empresas asignadas a mi cuenta' : 'Cartera de empresas autorizadas'}
                  subtitle="Empresas visibles según tus permisos"
                />
                <div className="company-filters">
                  <label>
                    Estado
                    <select value={companyStatusFilter} onChange={(event) => setCompanyStatusFilter(event.target.value)}>
                      <option value="Todas">Todos los estados</option>
                      {companyStatuses.map((status) => <option key={status} value={status}>{status}</option>)}
                    </select>
                  </label>
                  <span>{visibleCompanies.length} resultado{visibleCompanies.length === 1 ? '' : 's'}</span>
                </div>
                <CompanyTable companies={visibleCompanies} />
              </section>
              {user.role === 'ADMIN' && (
                <AdminStudioView
                  section="empresas"
                  companies={companies}
                  currentUsername={user.username}
                  onRefreshCompanies={triggerRefresh}
                />
              )}
            </div>
          )}

          {!loadingData && (view === 'compras' || view === 'ventas' || view === 'comprobantes') && user.role === 'CLIENT' && (
            <PortalView section={view === 'compras' ? 'compras' : view === 'ventas' ? 'ventas' : 'resumen'} />
          )}

          {!loadingData && (view === 'compras' || view === 'ventas' || view === 'comprobantes') && internalRole && (
            <VouchersView
              companies={companies}
              vouchers={vouchers}
              userRole={user.role}
              voucherTypeFilter={view === 'compras' ? 'COMPRA' : view === 'ventas' ? 'VENTA' : undefined}
              onRefresh={triggerRefresh}
            />
          )}

          {!loadingData && view === 'declaraciones' && user.role === 'CLIENT' && <PortalView section="declaraciones" />}

          {!loadingData && view === 'calendario' && user.role === 'CLIENT' && <PortalView section="calendario" />}

          {!loadingData && view === 'reportes' && user.role === 'CLIENT' && <PortalView section="reportes" />}

          {!loadingData && view === 'declaraciones' && internalRole && (
            <DeclarationsView
              companies={companies}
              declarations={declarations}
              user={user}
              onRefresh={triggerRefresh}
            />
          )}

          {!loadingData && (view === 'usuarios' || view === 'clientes' || view === 'asignaciones') && user.role === 'ADMIN' && (
            <AdminStudioView
              section={view}
              companies={companies}
              currentUsername={user.username}
              onRefreshCompanies={triggerRefresh}
            />
          )}

          {!loadingData && view === 'auditoria' && user.role === 'ADMIN' && (
            <AuditView companies={companies} />
          )}

          {!loadingData && view === 'asistente' && internalRole && (
            <section className="panel assistant-panel">
              <PanelHeader
                title="Asistente contable explicativo (RN-016)"
                subtitle="Consulta orientativa con Gemini sobre comprobantes validados; nunca aprueba ni excluye por sí solo"
              />
              <div className="assistant-chat-intro">
                <span><Sparkles size={17} /></span>
                <div><strong>¿Qué necesitas revisar?</strong><p>Consulta sobre una empresa y período. La respuesta es orientativa y requiere revisión del contador.</p></div>
              </div>
              <div className="prompt-presets">
                <span>Consultas sugeridas:</span>
                <button
                  type="button"
                  className="preset-chip"
                  onClick={() => setAssistantQuestion('Resume las observaciones y errores detectados en este período y qué sustento debería revisar el contador.')}
                >
                  Explicar observaciones del período
                </button>
                <button
                  type="button"
                  className="preset-chip"
                  onClick={() => setAssistantQuestion('¿Qué comprobantes presentan diferencia aritmética o emisión fuera del período y cuál es su impacto operativo?')}
                >
                  Revisar discrepancias de importes y fechas
                </button>
              </div>
              <form className="assistant-form" onSubmit={(event) => void handleAskAssistant(event)}>
                <div className="assistant-fields">
                  <label>
                    Empresa autorizada
                    <select
                      value={assistantCompany}
                      onChange={(event) => {
                        setAssistantCompany(event.target.value)
                        setAssistantAskedQuestion('')
                        setAssistantResult(null)
                      }}
                      required
                    >
                      {companies.map((company) => (
                        <option key={company.ruc} value={company.ruc}>{company.name} ({company.ruc})</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Período (opcional)
                    <input
                      value={assistantPeriod}
                      onChange={(event) => {
                        setAssistantPeriod(event.target.value)
                        setAssistantAskedQuestion('')
                        setAssistantResult(null)
                      }}
                      placeholder="AAAA-MM"
                      pattern="[0-9]{4}-(0[1-9]|1[0-2])"
                    />
                  </label>
                </div>
                <label>
                  Pregunta para revisión contable
                  <textarea
                    value={assistantQuestion}
                    onChange={(event) => setAssistantQuestion(event.target.value)}
                    maxLength={1200}
                    rows={4}
                    placeholder="Por ejemplo: explica las observaciones registradas para este período y qué evidencia conviene solicitar."
                    required
                  />
                </label>
                <p className="assistant-privacy">
                  Privacidad y control: se envían únicamente tu consulta y hasta 10 comprobantes resumidos de la empresa seleccionada (`store: false`). No se envían archivos originales ni credenciales.
                </p>
                <button className="primary-button" type="submit" disabled={assistantBusy || !companies.length}>
                  <Sparkles size={16} /> {assistantBusy ? 'Consultando a Gemini…' : 'Consultar asistente IA'}
                </button>
                {assistantError && <p className="form-error" role="alert">{assistantError}</p>}
              </form>
              {assistantResult && (
                <div className="assistant-conversation" aria-live="polite">
                  <div className="assistant-user-message">{assistantAskedQuestion}</div>
                  <div className="assistant-response-row">
                    <span className="assistant-bot-mark"><Sparkles size={15} /></span>
                    <div className="assistant-answer">
                      <div className="assistant-answer-heading">
                        <strong>Respuesta orientativa</strong>
                        <span>Modelo: {assistantResult.model}</span>
                      </div>
                      <p>{assistantResult.answer}</p>
                      <small>{assistantResult.contextNotice} Requiere revisión humana.</small>
                    </div>
                  </div>
                </div>
              )}
            </section>
          )}

          {!loadingData && view === 'alertas' && internalRole && (
            <section className="panel">
              <PanelHeader
                title="Alertas de trabajo"
                subtitle="Pendientes calculados desde los datos disponibles; no son notificaciones persistentes."
              />
              <div className="dashboard-alert-list">
                {unresolvedFindings > 0 && (
                  <button type="button" className="dashboard-alert-row" onClick={() => setView('comprobantes')}>
                    <span className="dashboard-alert-icon amber"><FileCheck2 size={17} /></span>
                    <span><strong>Observaciones por revisar</strong><small>Requieren evaluación del operador</small></span>
                    <b className="status pending">{unresolvedFindings}</b>
                  </button>
                )}
                {pendingDeclarations > 0 && (
                  <button type="button" className="dashboard-alert-row" onClick={() => setView('declaraciones')}>
                    <span className="dashboard-alert-icon blue"><CalendarDays size={17} /></span>
                    <span><strong>Declaraciones en curso</strong><small>Borradores, pendientes de aprobación u observadas</small></span>
                    <b className="status pending">{pendingDeclarations}</b>
                  </button>
                )}
                {user.role === 'ADMIN' && (summary?.aprobacionesPendientes ?? 0) > 0 && (
                  <button type="button" className="dashboard-alert-row" onClick={() => setView('declaraciones')}>
                    <span className="dashboard-alert-icon blue"><ShieldCheck size={17} /></span>
                    <span><strong>Aprobaciones pendientes</strong><small>Requieren revisión del administrador</small></span>
                    <b className="status pending">{summary?.aprobacionesPendientes}</b>
                  </button>
                )}
                {unresolvedFindings === 0 && pendingDeclarations === 0 && !(user.role === 'ADMIN' && (summary?.aprobacionesPendientes ?? 0) > 0) && (
                  <div className="dashboard-clear"><ShieldCheck size={19} /><span>No hay pendientes de seguimiento registrados.</span></div>
                )}
              </div>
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
      <div><span>{label}</span><strong className="num-col">{value}</strong><small>{note}</small></div>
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
      {action && (
        <button className="secondary-button" type="button" onClick={action}>
          Ver cartera completa <ChevronRight size={16} />
        </button>
      )}
    </div>
  )
}

function CompanyTable({ companies }: { companies: Company[] }) {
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
                    <span className={`status ${companyStatusTone(company.status)}`}>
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

function companyStatusTone(status: string): 'ok' | 'pending' {
  return ['AL DÍA', 'ACTIVA', 'ACTIVO', 'VIGENTE', 'VINCULADA'].includes(status.trim().toUpperCase())
    ? 'ok'
    : 'pending'
}

function DashboardInsights({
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

export default App
