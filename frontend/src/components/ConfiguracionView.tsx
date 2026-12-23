import { useEffect, useState } from 'react'
import { BellOff, ChevronRight, Database, ShieldCheck } from 'lucide-react'
import { getHealth } from '../api'
import type { Company, SessionUser } from '../api'
import { initials } from '../lib/format'
import type { ViewId } from '../navigation'
import { isUnavailableView, roleLabels, viewIcons, viewLabels } from '../navigation'
import { PanelHeader } from './PanelHeader'

type Props = {
  user: SessionUser
  companies: Company[]
  navigation: ViewId[]
  compactMode: boolean
  onToggleCompact: (value: boolean) => void
  onNavigate: (view: ViewId) => void
  onResetNotifications: () => void
}

export function ConfiguracionView({
  user,
  companies,
  navigation,
  compactMode,
  onToggleCompact,
  onNavigate,
  onResetNotifications,
}: Props) {
  const [health, setHealth] = useState<{ status: string; service: string } | null>(null)
  const [healthError, setHealthError] = useState('')
  const [notificationsReset, setNotificationsReset] = useState(false)

  useEffect(() => {
    let active = true
    getHealth()
      .then((data) => {
        if (active) {
          setHealth(data)
          setHealthError('')
        }
      })
      .catch((error: unknown) => {
        if (active) setHealthError(error instanceof Error ? error.message : 'No se pudo consultar el servicio.')
      })
    return () => {
      active = false
    }
  }, [])

  function resetNotifications() {
    onResetNotifications()
    setNotificationsReset(true)
  }

  return (
    <div className="stack-gap">
      <section className="panel">
        <PanelHeader
          title="Mi cuenta"
          subtitle="Identidad con la que operas en el estudio y empresas autorizadas para tu rol"
        />
        <div className="settings-account">
          <span className="avatar settings-avatar">{initials(user.username)}</span>
          <div>
            <strong>{user.username}</strong>
            <span>{roleLabels[user.role]}</span>
          </div>
          <span className="badge-tag">{companies.length} empresa(s) en alcance</span>
        </div>
        <div className="chip-list settings-companies">
          {companies.map((company) => (
            <span key={company.ruc} className="ruc-chip">{company.name} · {company.ruc}</span>
          ))}
          {companies.length === 0 && <span className="muted-copy">Sin empresas vinculadas a esta cuenta.</span>}
        </div>
        <p className="settings-note">
          <ShieldCheck size={14} /> La sesión usa cookies seguras con token CSRF y contraseñas cifradas con BCrypt.
          Los permisos no se cambian desde aquí.
        </p>
      </section>

      <section className="panel">
        <PanelHeader
          title="Preferencias de trabajo"
          subtitle="Ajustes que se guardan en este navegador y no alteran tu cuenta"
        />
        <label className="switch-row">
          <span>
            <strong>Tablas compactas</strong>
            <small>Reduce el alto de filas para revisar más comprobantes en pantalla.</small>
          </span>
          <input
            type="checkbox"
            checked={compactMode}
            onChange={(event) => onToggleCompact(event.target.checked)}
          />
        </label>
        <div className="switch-row">
          <span>
            <strong>Notificaciones leídas</strong>
            <small>Vuelve a marcar los pendientes como no leídos en la campana.</small>
          </span>
          {notificationsReset ? (
            <span className="status ok">Restablecidas</span>
          ) : (
            <button type="button" className="secondary-button" onClick={resetNotifications}>
              <BellOff size={14} /> Restablecer
            </button>
          )}
        </div>
      </section>

      <section className="panel">
        <PanelHeader
          title="Estado del servicio"
          subtitle="Comprobación directa contra la API configurada"
        />
        <div className="service-status">
          <Database size={16} />
          {health ? (
            <>
              <span className={`status ${health.status === 'UP' ? 'ok' : 'danger'}`}>
                {health.status === 'UP' ? 'Operativo' : health.status}
              </span>
              <span className="muted-copy">Servicio: {health.service}</span>
            </>
          ) : healthError ? (
            <span className="inline-alert is-error">{healthError}</span>
          ) : (
            <span className="muted-copy">Consultando…</span>
          )}
        </div>
        <p className="settings-note">
          Entorno: {import.meta.env.MODE === 'production' ? 'despliegue web (Vercel → Render)' : 'desarrollo local'} ·
          Balancia beta.
        </p>
      </section>

      <section className="panel">
        <PanelHeader
          title="Accesos rápidos"
          subtitle="Módulos disponibles para tu rol"
        />
        <div className="shortcut-grid">
          {navigation
            .filter((view) => view !== 'resumen' && view !== 'configuracion' && !isUnavailableView(view, user.role))
            .map((view) => {
              const Icon = viewIcons[view]
              return (
                <button key={view} type="button" className="shortcut-tile" onClick={() => onNavigate(view)}>
                  <span><Icon size={17} /></span>
                  <strong>{viewLabels[view]}</strong>
                  <ChevronRight size={15} />
                </button>
              )
            })}
        </div>
      </section>
    </div>
  )
}
