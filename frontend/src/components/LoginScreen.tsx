import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { ShieldCheck } from 'lucide-react'
import type { DemoAccountInfo, UserRole } from '../api'
import { roleLabels } from '../navigation'
import { BrandMark } from './Brand'

export function LoginScreen({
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
          <div className="brand-mark login-mark"><BrandMark size={23} /></div>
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
