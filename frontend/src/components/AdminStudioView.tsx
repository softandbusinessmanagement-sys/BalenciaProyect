import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Building2, KeyRound, Plus, UserCheck, UserPlus, X } from 'lucide-react'
import {
  assignOperatorCompany,
  createCompanyAdmin,
  createUserAdmin,
  getUsersAdmin,
  unassignOperatorCompany,
  updateUserStatusAdmin,
} from '../api'
import type { AdminUserSummary, Company, UserRole } from '../api'
import { matchesQuery } from '../lib/search'

type Props = {
  section: 'empresas' | 'usuarios' | 'clientes' | 'asignaciones'
  companies: Company[]
  currentUsername: string
  onRefreshCompanies: () => void
}

export function AdminStudioView({ section, companies, currentUsername, onRefreshCompanies }: Props) {
  const [users, setUsers] = useState<AdminUserSummary[]>([])
  const [loadedInitial, setLoadedInitial] = useState(false)
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)
  const [busy, setBusy] = useState(false)

  // New company form
  const [ruc, setRuc] = useState('')
  const [companyName, setCompanyName] = useState('')
  const [regime, setRegime] = useState('MYPE Tributario')
  const [due, setDue] = useState('18 Ene')

  // New user form
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [selectedRole, setSelectedRole] = useState<UserRole>('OPERATOR')
  const role: UserRole = section === 'clientes' ? 'CLIENT' : selectedRole
  const [clientCompanyRuc, setClientCompanyRuc] = useState(companies[0]?.ruc ?? '')

  // Assignment selector per operator
  const [pendingAssignRuc, setPendingAssignRuc] = useState<Record<number, string>>({})
  const [userSearch, setUserSearch] = useState('')

  const effectiveClientRuc = clientCompanyRuc || companies[0]?.ruc || ''
  const loading = !loadedInitial
  const visibleUsers = users.filter((user) => {
    if (section === 'clientes') return user.role === 'CLIENT'
    if (section === 'asignaciones') return user.role === 'OPERATOR'
    if (section === 'usuarios') return user.role !== 'CLIENT'
    return false
  }).filter((user) => matchesQuery(
    `${user.username} ${user.role} ${user.assignedCompanies.join(' ')} ${user.clientCompanyRuc ?? ''}`,
    userSearch,
  ))

  async function loadUsers() {
    try {
      const data = await getUsersAdmin()
      setUsers(data)
    } catch (error) {
      setFeedback({
        kind: 'error',
        text: error instanceof Error ? error.message : 'No se pudo cargar el directorio de usuarios.',
      })
    } finally {
      setLoadedInitial(true)
    }
  }

  useEffect(() => {
    let active = true
    getUsersAdmin()
      .then((data) => {
        if (active) setUsers(data)
      })
      .catch((error: unknown) => {
        if (active) {
          setFeedback({
            kind: 'error',
            text: error instanceof Error ? error.message : 'No se pudo cargar el directorio de usuarios.',
          })
        }
      })
      .finally(() => {
        if (active) setLoadedInitial(true)
      })
    return () => {
      active = false
    }
  }, [])

  function generateStrongPassword() {
    const alphabet = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#$%'
    const bytes = new Uint8Array(16)
    crypto.getRandomValues(bytes)
    const generated = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('')
    setPassword(generated)
  }

  async function handleCreateCompany(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setFeedback(null)
    try {
      const created = await createCompanyAdmin({
        ruc: ruc.trim(),
        name: companyName.trim(),
        regime,
        due: due.trim() || undefined,
      })
      setRuc('')
      setCompanyName('')
      setFeedback({
        kind: 'ok',
        text: `Empresa ${created.name} (RUC ${created.ruc}) incorporada al estudio y auditada.`,
      })
      onRefreshCompanies()
    } catch (error) {
      setFeedback({
        kind: 'error',
        text: error instanceof Error ? error.message : 'No se pudo registrar la empresa.',
      })
    } finally {
      setBusy(false)
    }
  }

  async function handleCreateUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setFeedback(null)
    try {
      const created = await createUserAdmin({
        username: username.trim(),
        password,
        role,
        clientCompanyRuc: role === 'CLIENT' ? effectiveClientRuc : undefined,
      })
      setUsername('')
      setPassword('')
      setFeedback({
        kind: 'ok',
        text: `Cuenta ${created.username} (${created.role}) creada con contraseña cifrada BCrypt.`,
      })
      await loadUsers()
    } catch (error) {
      setFeedback({
        kind: 'error',
        text: error instanceof Error ? error.message : 'No se pudo crear el usuario.',
      })
    } finally {
      setBusy(false)
    }
  }

  async function handleToggleUser(user: AdminUserSummary) {
    setBusy(true)
    setFeedback(null)
    try {
      await updateUserStatusAdmin(user.id, !user.enabled)
      setFeedback({
        kind: 'ok',
        text: `Estado de ${user.username} actualizado a ${!user.enabled ? 'Activo' : 'Inactivo'}.`,
      })
      await loadUsers()
    } catch (error) {
      setFeedback({
        kind: 'error',
        text: error instanceof Error ? error.message : 'No se pudo actualizar el estado.',
      })
    } finally {
      setBusy(false)
    }
  }

  async function handleAssign(userId: number) {
    const targetRuc = pendingAssignRuc[userId] || companies[0]?.ruc
    if (!targetRuc) return
    setBusy(true)
    setFeedback(null)
    try {
      await assignOperatorCompany(userId, targetRuc)
      setFeedback({ kind: 'ok', text: `Empresa ${targetRuc} asignada con trazabilidad.` })
      await loadUsers()
      onRefreshCompanies()
    } catch (error) {
      setFeedback({
        kind: 'error',
        text: error instanceof Error ? error.message : 'No se pudo asignar la empresa.',
      })
    } finally {
      setBusy(false)
    }
  }

  async function handleUnassign(userId: number, companyRuc: string) {
    setBusy(true)
    setFeedback(null)
    try {
      await unassignOperatorCompany(userId, companyRuc)
      setFeedback({ kind: 'ok', text: `Asignación de ${companyRuc} retirada y registrada en auditoría.` })
      await loadUsers()
      onRefreshCompanies()
    } catch (error) {
      setFeedback({
        kind: 'error',
        text: error instanceof Error ? error.message : 'No se pudo retirar la asignación.',
      })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="stack-gap">
      {feedback && (
        <div className={`inline-alert ${feedback.kind === 'error' ? 'is-error' : 'is-ok'}`} role="status">
          {feedback.text}
        </div>
      )}

      {section === 'empresas' && (
        <section className="panel">
          <div className="panel-header">
            <div>
              <h2><Building2 size={16} /> Registrar empresa cliente (RN-001)</h2>
              <p>Controla formato de 11 dígitos e impide duplicar RUCs en el estudio</p>
            </div>
          </div>
          <form className="compact-form padded-form" onSubmit={(e) => void handleCreateCompany(e)}>
            <div className="two-cols">
              <label>
                RUC (11 dígitos)
                <input
                  value={ruc}
                  onChange={(e) => setRuc(e.target.value)}
                  pattern="\d{11}"
                  maxLength={11}
                  placeholder="20605544332"
                  required
                />
              </label>
              <label>
                Régimen tributario
                <select value={regime} onChange={(e) => setRegime(e.target.value)}>
                  <option value="General">Régimen General</option>
                  <option value="MYPE Tributario">MYPE Tributario</option>
                  <option value="Especial">Régimen Especial (RER)</option>
                </select>
              </label>
            </div>
            <div className="two-cols">
              <label>
                Razón social
                <input
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="Importaciones Horizonte SAC"
                  required
                />
              </label>
              <label>
                Vencimiento referencial
                <input
                  value={due}
                  onChange={(e) => setDue(e.target.value)}
                  placeholder="18 Ene"
                />
              </label>
            </div>
            <button className="primary-button" type="submit" disabled={busy}>
              <Plus size={15} /> Incorporar empresa
            </button>
          </form>
        </section>
      )}

      {(section === 'usuarios' || section === 'clientes') && (
        <section className="panel">
          <div className="panel-header">
            <div>
              <h2><UserPlus size={16} /> {section === 'clientes' ? 'Crear acceso de cliente' : 'Crear usuario del estudio'}</h2>
              <p>{section === 'clientes' ? 'Vincula la cuenta a una única empresa empresarial' : 'Provisiona operadores contables y administradores'}</p>
            </div>
          </div>
          <form className="compact-form padded-form" onSubmit={(e) => void handleCreateUser(e)}>
            <div className="two-cols">
              <label>
                Nombre de usuario
                <input
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="operador.lima"
                  pattern="[A-Za-z0-9._-]{3,60}"
                  required
                />
              </label>
              <label>
                Rol en plataforma
                <select value={role} onChange={(e) => setSelectedRole(e.target.value as UserRole)} disabled={section === 'clientes'}>
                  {section === 'clientes' ? (
                    <option value="CLIENT">CLIENT (Portal empresarial)</option>
                  ) : (
                    <>
                      <option value="OPERATOR">OPERATOR (Operador contable)</option>
                      <option value="ADMIN">ADMIN (Supervisor estudio)</option>
                    </>
                  )}
                </select>
              </label>
            </div>
            <label>
              Contraseña inicial (mínimo 12 caracteres)
              <div className="inline-input-action">
                <input
                  type="text"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  minLength={12}
                  placeholder="Clave inicial segura…"
                  required
                />
                <button type="button" className="secondary-button" onClick={generateStrongPassword}>
                  <KeyRound size={14} /> Generar
                </button>
              </div>
            </label>
            {role === 'CLIENT' && (
              <label>
                Empresa única vinculada (RN-007)
                <select
                  value={effectiveClientRuc}
                  onChange={(e) => setClientCompanyRuc(e.target.value)}
                  required
                >
                  {companies.map((c) => (
                    <option key={c.ruc} value={c.ruc}>{c.name} ({c.ruc})</option>
                  ))}
                </select>
              </label>
            )}
            <button className="primary-button" type="submit" disabled={busy}>
              <UserCheck size={15} /> Crear cuenta
            </button>
          </form>
        </section>
      )}

      {section !== 'empresas' && <section className="panel">
        <div className="panel-header wrap-header">
          <div>
            <h2>
              {section === 'clientes' ? 'Clientes empresariales' : section === 'asignaciones' ? 'Asignaciones de operadores' : 'Usuarios del estudio'}
              {' '}({visibleUsers.length})
            </h2>
            <p>
              {section === 'clientes'
                ? 'Cada cuenta de cliente solo puede consultar la información autorizada de su empresa.'
                : section === 'asignaciones'
                  ? 'Los operadores solo acceden a las empresas asignadas aquí.'
                  : 'Administra cuentas del equipo y su estado de acceso.'}
            </p>
          </div>
          <div className="filter-bar">
            <input
              aria-label="Buscar usuario"
              placeholder="Buscar usuario o RUC…"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
            />
          </div>
        </div>

        {loading ? (
          <div className="empty-state">Cargando cuentas registradas…</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Usuario</th>
                  {section !== 'asignaciones' && <th>Rol</th>}
                  <th>Estado</th>
                  <th>{section === 'clientes' ? 'Empresa vinculada' : 'Alcance de empresas (RUC)'}</th>
                  {section === 'asignaciones' && <th>Asignar empresa</th>}
                </tr>
              </thead>
              <tbody>
                {visibleUsers.map((u) => {
                  const unassignedCompanies = companies.filter((c) => !u.assignedCompanies.includes(c.ruc))
                  return (
                    <tr key={u.id}>
                      <td><strong>{u.username}</strong></td>
                      {section !== 'asignaciones' && <td><span className="badge-tag">{u.role}</span></td>}
                      <td>
                        <span className={`status ${u.enabled ? 'ok' : 'danger'}`}>
                          {u.enabled ? 'Activa' : 'Desactivada'}
                        </span>
                        {u.username !== currentUsername && (
                          <button
                            type="button"
                            className="link-action"
                            disabled={busy}
                            onClick={() => void handleToggleUser(u)}
                          >
                            {u.enabled ? 'Desactivar' : 'Reactivar'}
                          </button>
                        )}
                      </td>
                      <td>
                        {u.role === 'CLIENT' && u.clientCompanyRuc ? (
                          <span className="ruc-chip">
                            {companies.find((company) => company.ruc === u.clientCompanyRuc)?.name ?? 'Empresa vinculada'} · {u.clientCompanyRuc}
                          </span>
                        ) : u.role === 'ADMIN' ? (
                          <span className="muted-copy">Todas las empresas del estudio</span>
                        ) : u.assignedCompanies.length === 0 ? (
                          <span className="muted-copy">Sin empresas asignadas</span>
                        ) : (
                          <div className="chip-list">
                            {u.assignedCompanies.map((assignedRuc) => (
                              <span key={assignedRuc} className="ruc-chip">
                                {assignedRuc}
                                {section === 'asignaciones' && u.role === 'OPERATOR' && (
                                  <button
                                    type="button"
                                    aria-label={`Quitar ${assignedRuc}`}
                                    disabled={busy}
                                    onClick={() => void handleUnassign(u.id, assignedRuc)}
                                  >
                                    <X size={12} />
                                  </button>
                                )}
                              </span>
                            ))}
                          </div>
                        )}
                      </td>
                      {section === 'asignaciones' && <td>
                        {u.role === 'OPERATOR' && unassignedCompanies.length > 0 ? (
                          <div className="inline-assign">
                            <select
                              aria-label={`Empresa para ${u.username}`}
                              value={pendingAssignRuc[u.id] ?? unassignedCompanies[0]?.ruc ?? ''}
                              onChange={(e) =>
                                setPendingAssignRuc((prev) => ({ ...prev, [u.id]: e.target.value }))
                              }
                            >
                              {unassignedCompanies.map((c) => (
                                <option key={c.ruc} value={c.ruc}>{c.name} ({c.ruc})</option>
                              ))}
                            </select>
                            <button
                              type="button"
                              className="secondary-button"
                              disabled={busy}
                              onClick={() => void handleAssign(u.id)}
                            >
                              Asignar
                            </button>
                          </div>
                        ) : (
                          <span className="muted-copy">—</span>
                        )}
                      </td>}
                    </tr>
                  )
                })}
                {visibleUsers.length === 0 && (
                  <tr><td colSpan={4}>No hay cuentas para mostrar en este módulo.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>}
    </div>
  )
}
