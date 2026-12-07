export type UserRole = 'ADMIN' | 'OPERATOR' | 'CLIENT'

export type SessionUser = {
  username: string
  role: UserRole
  companies: string[]
}

export type Company = {
  ruc: string
  name: string
  regime: string
  status?: string
  operator?: string
  due?: string
  observations?: number
}

export type DashboardSummary = {
  empresasActivas: number
  observaciones: number
  declaracionesPendientes: number
  aprobacionesPendientes: number
}

export type Voucher = {
  id: number
  companyRuc: string
  period: string
  voucherType: string
  counterpartyRuc: string
  documentType: string
  series: string
  documentNumber: string
  issueDate: string
  currency: string
  total: number
  validationStatus: string
  validationMeaning: string
  findings: Array<{ id: number; message: string; severity: string }>
}

export type Declaration = {
  id: number
  companyRuc: string
  period: string
  declarationType: string
  status: string
  preparedBy: string
  updatedAt: string
}

export type AuditEvent = {
  id: number
  actor: string
  companyRuc: string
  entityType: string
  entityId: string
  operation: string
  occurredAt: string
}

export type ImportResult = {
  id: number
  period: string
  status: string
  processed: number
  inserted: number
  skipped: number
  rejected: number
  errors: string[]
}

export type AssistantResponse = {
  answer: string
  model: string
  contextNotice: string
  requiresHumanReview: boolean
}

export class ApiError extends Error {
  readonly status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

type CsrfResponse = {
  token: string
  headerName: string
}

async function csrfHeaders(): Promise<Record<string, string>> {
  const response = await fetch('/api/auth/csrf', { credentials: 'include' })
  if (!response.ok) {
    throw new ApiError('No se pudo iniciar una solicitud segura.', response.status)
  }

  const csrf = await response.json() as CsrfResponse
  return { [csrf.headerName]: csrf.token }
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, { ...init, credentials: 'include' })
  const body = await response.text()

  if (!response.ok) {
    let message = `La solicitud falló (${response.status}).`
    if (body) {
      try {
        const parsed = JSON.parse(body) as { message?: string }
        message = parsed.message || message
      } catch {
        message = body
      }
    }
    throw new ApiError(message, response.status)
  }

  return JSON.parse(body) as T
}

export function getCurrentUser(): Promise<SessionUser> {
  return requestJson<SessionUser>('/api/auth/me')
}

export async function signIn(username: string, password: string): Promise<SessionUser> {
  const headers = await csrfHeaders()
  headers['Content-Type'] = 'application/x-www-form-urlencoded'
  const form = new URLSearchParams({ username, password })

  await requestJson<{ authenticated: boolean }>('/api/auth/login', {
    method: 'POST',
    headers,
    body: form,
  })
  return getCurrentUser()
}

export async function signOut(): Promise<void> {
  const headers = await csrfHeaders()
  const response = await fetch('/api/auth/logout', {
    method: 'POST',
    headers,
    credentials: 'include',
  })
  if (!response.ok) {
    throw new ApiError('No se pudo cerrar la sesión.', response.status)
  }
}

export function getCompanies(): Promise<Company[]> {
  return requestJson<Company[]>('/api/empresas')
}

export function getDashboardSummary(): Promise<DashboardSummary> {
  return requestJson<DashboardSummary>('/api/dashboard')
}

export function getVouchers(): Promise<Voucher[]> {
  return requestJson<Voucher[]>('/api/comprobantes')
}

export function getDeclarations(): Promise<Declaration[]> {
  return requestJson<Declaration[]>('/api/declaraciones')
}

export function getAuditEvents(): Promise<AuditEvent[]> {
  return requestJson<AuditEvent[]>('/api/auditoria')
}

export async function importCsv(companyRuc: string, file: File): Promise<ImportResult> {
  const headers = await csrfHeaders()
  const form = new FormData()
  form.append('archivo', file)

  return requestJson<ImportResult>(`/api/empresas/${encodeURIComponent(companyRuc)}/importaciones`, {
    method: 'POST',
    headers,
    body: form,
  })
}

export async function askAssistant(
  companyRuc: string,
  period: string,
  question: string,
): Promise<AssistantResponse> {
  const headers = await csrfHeaders()
  headers['Content-Type'] = 'application/json'

  return requestJson<AssistantResponse>('/api/ia/consultas', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      companyRuc,
      period: period || null,
      question,
    }),
  })
}
