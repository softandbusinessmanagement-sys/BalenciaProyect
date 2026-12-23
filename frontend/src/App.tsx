import { useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import {
  AlertTriangle,
  Bell,
  Building2,
  CalendarDays,
  ChevronRight,
  FileCheck2,
  FileText,
  LogOut,
  MessageSquareText,
  Search,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import {
  ApiError,
  askAssistant,
  getCompanies,
  getCurrentUser,
  getDashboardSummary,
  getDeclarations,
  getDemoInfo,
  getServiceRequests,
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
  ServiceRequest,
  SessionUser,
  UserRole,
  Voucher,
} from './api'
import { AdminStudioView } from './components/AdminStudioView'
import { AssistantView } from './components/AssistantView'
import { AuditView } from './components/AuditView'
import { BrandMark } from './components/Brand'
import { CompanyTable } from './components/CompanyTable'
import { ConfiguracionView } from './components/ConfiguracionView'
import { DashboardInsights } from './components/DashboardInsights'
import { DeclarationsView } from './components/DeclarationsView'
import { DocumentosView } from './components/DocumentosView'
import { LoginScreen } from './components/LoginScreen'
import { Metric } from './components/Metric'
import { PanelHeader } from './components/PanelHeader'
import { PortalView } from './components/PortalView'
import { ReportesView } from './components/ReportesView'
import { SolicitudesView } from './components/SolicitudesView'
import { VouchersView } from './components/VouchersView'
import { useHashView } from './hooks/useHashView'
import { initials, statusTone } from './lib/format'
import { currentPeriod } from './lib/periods'
import { matchesQuery } from './lib/search'
import {
  isUnavailableView,
  navGroups,
  roleLabels,
  unavailableViewReason,
  viewIcons,
  viewLabels,
} from './navigation'
import type { ViewId } from './navigation'
import './App.css'

type SearchItem = {
  key: string
  title: string
  detail: string
  icon: ReactNode
  action: () => void
}

type SearchGroup = {
  label: string
  items: SearchItem[]
}


function App() {
  const [authState, setAuthState] = useState<'checking' | 'anonymous' | 'signed-in'>('checking')
  const [user, setUser] = useState<SessionUser | null>(null)
  const [demoAccounts, setDemoAccounts] = useState<DemoAccountInfo[]>([])
  const [loginBusy, setLoginBusy] = useState(false)
  const [loginError, setLoginError] = useState('')
  const [showLogin, setShowLogin] = useState(false)
  const [selectedPortal, setSelectedPortal] = useState<UserRole | null>(null)
  const navigation = useMemo<ViewId[]>(
    () => (user?.role === 'CLIENT'
      ? ['resumen', 'empresas', 'compras', 'ventas', 'declaraciones', 'calendario', 'reportes', 'solicitudes', 'configuracion']
      : user?.role === 'ADMIN'
        ? ['resumen', 'empresas', 'comprobantes', 'compras', 'ventas', 'declaraciones', 'usuarios', 'clientes', 'asignaciones', 'auditoria', 'asistente', 'alertas', 'calendario', 'reportes', 'documentos', 'solicitudes', 'configuracion']
        : ['resumen', 'empresas', 'comprobantes', 'compras', 'ventas', 'declaraciones', 'documentos', 'solicitudes', 'calendario', 'alertas', 'asistente', 'configuracion']),
    [user?.role],
  )
  const [view, setView] = useHashView<ViewId>(
    navigation,
    user?.role === 'OPERATOR' ? 'empresas' : 'resumen',
  )
  const [search, setSearch] = useState('')
  const [searchFocused, setSearchFocused] = useState(false)
  const searchInputRef = useRef<HTMLInputElement | null>(null)
  const [companyStatusFilter, setCompanyStatusFilter] = useState('Todas')
  const [companies, setCompanies] = useState<Company[]>([])
  const [summary, setSummary] = useState<DashboardSummary | null>(null)
  const [vouchers, setVouchers] = useState<Voucher[]>([])
  const [declarations, setDeclarations] = useState<Declaration[]>([])
  const [serviceRequests, setServiceRequests] = useState<ServiceRequest[]>([])
  const [loadedUser, setLoadedUser] = useState<SessionUser | null>(null)
  const [pageError, setPageError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)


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
  const [compactMode, setCompactMode] = useState(() => {
    try {
      return localStorage.getItem('balancia_tablas_compactas') === 'true'
    } catch {
      return false
    }
  })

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
        if (!window.location.hash) {
          setView(currentUser.role === 'OPERATOR' ? 'empresas' : 'resumen')
        }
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
  }, [setView])

  useEffect(() => {
    if (authState !== 'signed-in' || !user) return
    let active = true

    const loadCoreData = async () => {
      const [companyData, requestData] = await Promise.all([
        getCompanies(),
        getServiceRequests(),
      ])
      if (!active) return
      setCompanies(companyData)
      setServiceRequests(requestData)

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
    const handleShortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        searchInputRef.current?.focus()
        searchInputRef.current?.select()
      }
    }
    window.addEventListener('keydown', handleShortcut)
    return () => window.removeEventListener('keydown', handleShortcut)
  }, [])

  useEffect(() => {
    if (!notificationsOpen) return
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setNotificationsOpen(false)
    }
    window.addEventListener('keydown', handleEscape)
    return () => window.removeEventListener('keydown', handleEscape)
  }, [notificationsOpen])

  const companyStatuses = useMemo(
    () => [...new Set(companies.map((company) => company.status).filter((status): status is string => Boolean(status)))].sort(),
    [companies],
  )

  const visibleCompanies = useMemo(
    () => companies.filter((company) => {
      const matchesSearch = matchesQuery(
        `${company.name} ${company.ruc} ${company.regime} ${company.status ?? ''} ${company.operator ?? ''}`,
        search,
      )
      const matchesStatus = companyStatusFilter === 'Todas' || company.status === companyStatusFilter
      return matchesSearch && matchesStatus
    }),
    [companies, companyStatusFilter, search],
  )

  const internalRole = user?.role === 'ADMIN' || user?.role === 'OPERATOR'

  const companyNamesByRuc = useMemo(
    () => new Map(companies.map((company) => [company.ruc, company.name])),
    [companies],
  )

  const globalSearchGroups = useMemo<SearchGroup[] | null>(() => {
    const query = search.trim()
    if (query.length < 2) return null
    const groups: SearchGroup[] = []

    const viewMatches = navigation
      .filter((id) => matchesQuery(viewLabels[id], query))
      .slice(0, 4)
      .map((id) => {
        const Icon = viewIcons[id]
        return {
          key: `view-${id}`,
          title: viewLabels[id],
          detail: 'Ir al módulo',
          icon: <Icon size={16} />,
          action: () => {
            setSearch('')
            setView(id)
          },
        }
      })
    if (viewMatches.length) groups.push({ label: 'Módulos', items: viewMatches })

    const companyMatches = companies
      .filter((company) => matchesQuery(`${company.name} ${company.ruc} ${company.regime} ${company.status ?? ''}`, query))
      .slice(0, 5)
      .map((company) => ({
        key: `company-${company.ruc}`,
        title: company.name,
        detail: `RUC ${company.ruc} · ${company.regime}`,
        icon: <Building2 size={16} />,
        action: () => setView('empresas'),
      }))
    if (companyMatches.length) groups.push({ label: 'Empresas', items: companyMatches })

    const voucherMatches = vouchers
      .filter((voucher) => matchesQuery(
        `${voucher.voucherType} ${voucher.documentType} ${voucher.series}-${voucher.documentNumber} ${voucher.counterpartyRuc} ${companyNamesByRuc.get(voucher.companyRuc) ?? ''} ${voucher.period} ${voucher.validationStatus}`,
        query,
      ))
      .slice(0, 5)
      .map((voucher) => ({
        key: `voucher-${voucher.id}`,
        title: `${voucher.documentType} ${voucher.series}-${voucher.documentNumber}`,
        detail: `${companyNamesByRuc.get(voucher.companyRuc) ?? voucher.companyRuc} · ${voucher.period} · ${voucher.voucherType}`,
        icon: <FileCheck2 size={16} />,
        action: () => setView('comprobantes'),
      }))
    if (voucherMatches.length) groups.push({ label: 'Comprobantes', items: voucherMatches })

    const declarationMatches = declarations
      .filter((declaration) => matchesQuery(
        `${declaration.declarationType} ${declaration.period} ${declaration.status} ${declaration.preparedBy} ${companyNamesByRuc.get(declaration.companyRuc) ?? ''} ${declaration.id}`,
        query,
      ))
      .slice(0, 5)
      .map((declaration) => ({
        key: `declaration-${declaration.id}`,
        title: `${companyNamesByRuc.get(declaration.companyRuc) ?? declaration.companyRuc} · #${declaration.id}`,
        detail: `${declaration.declarationType} · ${declaration.period} · ${declaration.status}`,
        icon: <FileText size={16} />,
        action: () => setView('declaraciones'),
      }))
    if (declarationMatches.length) groups.push({ label: 'Declaraciones', items: declarationMatches })

    return groups
  }, [companies, companyNamesByRuc, declarations, navigation, search, setView, vouchers])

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
      if (!window.location.hash) {
        setView(currentUser.role === 'OPERATOR' ? 'empresas' : 'resumen')
      }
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
      setServiceRequests([])
      setCompanyStatusFilter('Todas')
      setLoginError('')
      setShowLogin(false)
      setSelectedPortal(null)
    } catch (error) {
      setPageError(error instanceof Error ? error.message : 'No se pudo cerrar la sesión.')
    }
  }


  if (authState === 'checking') {
    return <main className="login-screen"><div className="session-check"><span className="brand-mark"><BrandMark size={22} /></span><p className="loading-message">Comprobando sesión activa…</p></div></main>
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
  const openRequests = serviceRequests.filter((request) =>
    request.status === 'ABIERTA' || request.status === 'EN_REVISION',
  ).length

  const notifications: Array<{ id: string; title: string; detail: string; tone: string; view: ViewId; icon: ReactNode }> = []
  if (openRequests > 0) {
    notifications.push({ id: `requests-${openRequests}`, title: 'Solicitudes pendientes', detail: `${openRequests} consulta(s) esperan respuesta del estudio`, tone: 'blue', view: 'solicitudes', icon: <MessageSquareText size={16} /> })
  }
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

  function resetReadNotifications() {
    setReadNotifications([])
    try {
      localStorage.removeItem('balancia_notificaciones_leidas')
    } catch {
      // Sin almacenamiento, el estado en memoria ya se reinició.
    }
  }

  function toggleCompactMode(value: boolean) {
    setCompactMode(value)
    try {
      localStorage.setItem('balancia_tablas_compactas', String(value))
    } catch {
      // La preferencia aplica solo a esta sesión si no hay almacenamiento.
    }
  }

  async function explainNotifications() {
    if (!internalRole) return
    const company = companies[0]?.ruc
    const period = currentPeriod()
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
        period,
        `Estos son los pendientes internos del estudio en ${period}:\n${detail}\n\nResume qué requiere atención primero y qué evidencia conviene revisar. No determines deducibilidad, validez tributaria ni presentación de declaraciones.`,
      )
      setNotificationAi(result)
    } catch (error) {
      setNotificationAiError(error instanceof Error ? error.message : 'No se pudo consultar a Gemini.')
    } finally {
      setNotificationAiBusy(false)
    }
  }

  return (
    <div className={`app-shell${compactMode ? ' is-compact' : ''}`}>
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark"><BrandMark size={21} /></div>
          <div><strong>Balancia</strong><span>{roleLabels[user.role]}</span></div>
        </div>
        <nav className="main-nav" aria-label="Navegación principal">
          {navGroups.map((group) => {
            const items = navigation.filter((item) => group.views.includes(item))
            if (items.length === 0) return null
            return (
              <div className="nav-group" key={group.label}>
                <span className="nav-group-label">{group.label}</span>
                {items.map((item) => {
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
              </div>
            )
          })}
        </nav>
        <div className="sidebar-bottom">
          <div className="user-card">
            <div className="avatar">{initials(displayName)}</div>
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
          <div
            className="search-wrap"
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setSearchFocused(false)
            }}
          >
            <div className="search-box">
              <Search size={18} />
              <input
                ref={searchInputRef}
                aria-label="Buscar empresa, comprobante, declaración o módulo"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                onFocus={() => setSearchFocused(true)}
                onKeyDown={(event) => {
                  if (event.key === 'Escape') {
                    setSearch('')
                    setSearchFocused(false)
                    event.currentTarget.blur()
                  }
                }}
                placeholder="Buscar empresa, comprobante, declaración…"
              />
              <kbd>Ctrl K</kbd>
            </div>
            {searchFocused && globalSearchGroups && (
              <div className="search-results" aria-label="Resultados de búsqueda">
                {globalSearchGroups.length === 0 && (
                  <p className="search-empty">Sin resultados para «{search.trim()}».</p>
                )}
                {globalSearchGroups.map((group) => (
                  <div className="search-group" key={group.label}>
                    <span className="search-group-label">{group.label}</span>
                    {group.items.map((item) => (
                      <button
                        key={item.key}
                        type="button"
                        className="search-result"
                        onClick={() => {
                          item.action()
                          setSearchFocused(false)
                        }}
                      >
                        <span className="search-result-icon">{item.icon}</span>
                        <span className="search-result-copy"><strong>{item.title}</strong><small>{item.detail}</small></span>
                        <ChevronRight size={14} />
                      </button>
                    ))}
                  </div>
                ))}
              </div>
            )}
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
                            <span className={`status ${statusTone(company.status || 'Vinculada')}`}>{company.status || 'Vinculada'}</span>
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
              globalQuery={search}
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
              globalQuery={search}
              onRefresh={triggerRefresh}
            />
          )}

          {!loadingData && view === 'reportes' && internalRole && (
            <ReportesView companies={companies} vouchers={vouchers} declarations={declarations} />
          )}

          {!loadingData && view === 'documentos' && internalRole && (
            <DocumentosView companies={companies} />
          )}

          {!loadingData && view === 'solicitudes' && (
            <SolicitudesView companies={companies} user={user} />
          )}

          {!loadingData && view === 'configuracion' && (
            <ConfiguracionView
              user={user}
              companies={companies}
              navigation={navigation}
              compactMode={compactMode}
              onToggleCompact={toggleCompactMode}
              onNavigate={(next) => {
                setPageError('')
                setView(next)
              }}
              onResetNotifications={resetReadNotifications}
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
            <AssistantView companies={companies} />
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
                {openRequests > 0 && (
                  <button type="button" className="dashboard-alert-row" onClick={() => setView('solicitudes')}>
                    <span className="dashboard-alert-icon blue"><MessageSquareText size={17} /></span>
                    <span><strong>Solicitudes pendientes</strong><small>Consultas de empresas esperando respuesta</small></span>
                    <b className="status pending">{openRequests}</b>
                  </button>
                )}
                {unresolvedFindings === 0 && pendingDeclarations === 0 && openRequests === 0 && !(user.role === 'ADMIN' && (summary?.aprobacionesPendientes ?? 0) > 0) && (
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

export default App
