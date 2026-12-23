export type UserRole = 'ADMIN' | 'OPERATOR' | 'CLIENT'

export type SessionUser = {
  username: string
  role: UserRole
  companies: string[]
}

export type DemoAccountInfo = {
  username: string
  role: UserRole
  description: string
}

export type DemoInfoResponse = {
  demoMode: boolean
  accounts: DemoAccountInfo[]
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
  errores?: number
  hallazgosTotales?: number
  resolucionesRegistradas?: number
  declaracionesPendientes: number
  aprobacionesPendientes: number
}

export type VoucherSourceInfo = {
  origin: string
  filename: string
  sourceSha256: string
  originId: string | null
  lineNumber: number
  originalPayload: string
  normalizationVersion: string
  importedBy: string
  importedAt: string
}

export type VoucherResolution = {
  id: number
  findingId: number
  decision: string
  reason: string
  evidenceReference: string | null
  resolvedBy: string
  createdAt: string
}

export type VoucherFinding = {
  id: number
  ruleCode: string
  ruleVersion: number
  severity: 'OBSERVATION' | 'ERROR' | string
  field: string
  actualValue: string
  referenceValue: string
  message: string
  resolutions: VoucherResolution[]
  createdAt: string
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
  subtotal: number
  tax: number
  total: number
  validationStatus: string
  validationMeaning: string
  source: VoucherSourceInfo
  findings: VoucherFinding[]
  createdAt: string
}

export type ImportHistoryItem = {
  id: number
  companyRuc: string
  period: string
  status: string
  origin: string
  filename: string
  sourceSha256: string
  processed: number
  inserted: number
  skipped: number
  rejected: number
  errors: string[]
  submittedBy: string
  createdAt: string
}

export type ImportResult = {
  id: number
  companyRuc: string
  period: string
  status: string
  processed: number
  inserted: number
  skipped: number
  rejected: number
  errors: string[]
  vouchers: Voucher[]
}

export type DeclarationVersionItem = {
  id: number
  version: number
  payload: Record<string, unknown>
  sha256: string
  createdBy: string
  createdAt: string
}

export type DeclarationApprovalItem = {
  id: number
  versionId: number
  decision: string
  comment: string
  approvedBy: string
  createdAt: string
}

export type DeclarationFilingItem = {
  id: number
  versionId: number
  officialReference: string
  result: string
  presentedAt: string
  evidenceReference: string
  recordedBy: string
  automaticSubmission: boolean
  createdAt: string
}

export type Declaration = {
  id: number
  companyRuc: string
  period: string
  declarationType: string
  status: string
  preparedBy: string
  currentVersion: number
  versions: DeclarationVersionItem[]
  approvals: DeclarationApprovalItem[]
  presentations: DeclarationFilingItem[]
  createdAt: string
  updatedAt: string
}

export type AuditEvent = {
  id: number
  actor: string
  companyRuc: string | null
  entityType: string
  entityId: string
  operation: string
  beforeValues: string | null
  afterValues: string | null
  occurredAt: string
}

export type AuditFilters = {
  empresaRuc?: string
  actor?: string
  entidad?: string
  operacion?: string
}

export type AssistantResponse = {
  answer: string
  model: string
  contextNotice: string
  requiresHumanReview: boolean
}

export type ServiceRequest = {
  id: number
  companyRuc: string
  subject: string
  message: string
  status: string
  createdBy: string
  response: string | null
  respondedBy: string | null
  createdAt: string
  updatedAt: string
}

export type AdminUserSummary = {
  id: number
  username: string
  role: UserRole
  enabled: boolean
  clientCompanyRuc: string | null
  assignedCompanies: string[]
}

export type ClientPortalSummary = {
  company: {
    ruc: string
    name: string
    regime: string
    due: string
    rucLastDigit: number
  }
  metrics: {
    totalVouchers: number
    verifiedVouchers: number
    underReviewVouchers: number
    salesPenTotal: number
    purchasesPenTotal: number
    publishedDeclarations: number
  }
  vouchers: Array<{
    id: number
    period: string
    voucherType: string
    counterpartyRuc: string
    documentType: string
    series: string
    documentNumber: string
    issueDate: string
    currency: string
    subtotal: number
    tax: number
    total: number
    operationalStatus: string
  }>
  declarations: Array<{
    id: number
    period: string
    declarationType: string
    status: string
    officialReference: string | null
    presentedAt: string | null
    evidenceReference: string | null
    updatedAt: string
  }>
  obligations: Array<{
    code: string
    title: string
    period: string
    dueDateLabel: string
    status: string
  }>
}

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/+$/, '') ?? ''

function apiUrl(path: string): string {
  return `${API_BASE}${path}`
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
  const response = await fetch(apiUrl('/api/auth/csrf'), { credentials: 'include' })
  if (!response.ok) {
    throw new ApiError('No se pudo iniciar una solicitud segura.', response.status)
  }

  const csrf = await response.json() as CsrfResponse
  return { [csrf.headerName]: csrf.token }
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(apiUrl(path), { ...init, credentials: 'include' })
  const body = await response.text()

  if (!response.ok) {
    let message = `La solicitud falló (${response.status}).`
    if (body) {
      try {
        const parsed = JSON.parse(body) as { message?: string; detail?: string; error?: string }
        message = parsed.message || parsed.detail || message
      } catch {
        message = body
      }
    }
    throw new ApiError(message, response.status)
  }

  return JSON.parse(body) as T
}

function buildQuery(params: Record<string, string | undefined>): string {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value && value.trim()) {
      search.set(key, value.trim())
    }
  }
  const encoded = search.toString()
  return encoded ? `?${encoded}` : ''
}

export function getDemoInfo(): Promise<DemoInfoResponse> {
  return requestJson<DemoInfoResponse>('/api/auth/demo-info')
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
  const response = await fetch(apiUrl('/api/auth/logout'), {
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

export function getVouchers(empresaRuc?: string, periodo?: string): Promise<Voucher[]> {
  return requestJson<Voucher[]>(`/api/comprobantes${buildQuery({ empresaRuc, periodo })}`)
}

export function getVoucherDetail(id: number): Promise<Voucher> {
  return requestJson<Voucher>(`/api/comprobantes/${id}`)
}

export function getImportHistory(empresaRuc?: string, periodo?: string): Promise<ImportHistoryItem[]> {
  return requestJson<ImportHistoryItem[]>(`/api/importaciones${buildQuery({ empresaRuc, periodo })}`)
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

export async function rerunVoucherValidation(voucherId: number): Promise<Voucher> {
  const headers = await csrfHeaders()
  return requestJson<Voucher>(`/api/comprobantes/${voucherId}/validaciones`, {
    method: 'POST',
    headers,
  })
}

export async function resolveVoucherFinding(
  voucherId: number,
  input: {
    findingId: number
    decision: 'CORREGIDO' | 'JUSTIFICADO' | 'EXCLUIDO'
    reason: string
    evidenceReference?: string
  },
): Promise<VoucherResolution> {
  const headers = await csrfHeaders()
  headers['Content-Type'] = 'application/json'
  return requestJson<VoucherResolution>(`/api/comprobantes/${voucherId}/resoluciones`, {
    method: 'POST',
    headers,
    body: JSON.stringify(input),
  })
}

export function getDeclarations(empresaRuc?: string): Promise<Declaration[]> {
  return requestJson<Declaration[]>(`/api/declaraciones${buildQuery({ empresaRuc })}`)
}

export function getDeclarationDetail(id: number): Promise<Declaration> {
  return requestJson<Declaration>(`/api/declaraciones/${id}`)
}

export async function createDeclaration(
  companyRuc: string,
  input: {
    period: string
    declarationType: string
    payload: Record<string, unknown>
  },
): Promise<Declaration> {
  const headers = await csrfHeaders()
  headers['Content-Type'] = 'application/json'
  return requestJson<Declaration>(`/api/empresas/${encodeURIComponent(companyRuc)}/declaraciones`, {
    method: 'POST',
    headers,
    body: JSON.stringify(input),
  })
}

export async function createDeclarationVersion(
  declarationId: number,
  payload: Record<string, unknown>,
): Promise<Declaration> {
  const headers = await csrfHeaders()
  headers['Content-Type'] = 'application/json'
  return requestJson<Declaration>(`/api/declaraciones/${declarationId}/versiones`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ payload }),
  })
}

export async function submitDeclarationForReview(declarationId: number): Promise<Declaration> {
  const headers = await csrfHeaders()
  return requestJson<Declaration>(`/api/declaraciones/${declarationId}/revision`, {
    method: 'POST',
    headers,
  })
}

export async function decideDeclarationApproval(
  declarationId: number,
  decision: 'APROBAR' | 'DEVOLVER',
  comment: string,
): Promise<Declaration> {
  const headers = await csrfHeaders()
  headers['Content-Type'] = 'application/json'
  return requestJson<Declaration>(`/api/declaraciones/${declarationId}/aprobacion`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ decision, comment }),
  })
}

export async function recordDeclarationPresentation(
  declarationId: number,
  input: {
    officialReference: string
    result: 'PRESENTADA' | 'RECHAZADA'
    presentedAt: string
    evidenceReference: string
  },
): Promise<Declaration> {
  const headers = await csrfHeaders()
  headers['Content-Type'] = 'application/json'
  return requestJson<Declaration>(`/api/declaraciones/${declarationId}/presentaciones`, {
    method: 'POST',
    headers,
    body: JSON.stringify(input),
  })
}

export function getAuditEvents(filters?: AuditFilters): Promise<AuditEvent[]> {
  return requestJson<AuditEvent[]>(`/api/auditoria${buildQuery(filters ?? {})}`)
}

export async function createCompanyAdmin(input: {
  ruc: string
  name: string
  regime: string
  due?: string
}): Promise<Company> {
  const headers = await csrfHeaders()
  headers['Content-Type'] = 'application/json'
  return requestJson<Company>('/api/admin/empresas', {
    method: 'POST',
    headers,
    body: JSON.stringify(input),
  })
}

export function getUsersAdmin(): Promise<AdminUserSummary[]> {
  return requestJson<AdminUserSummary[]>('/api/admin/usuarios')
}

export async function createUserAdmin(input: {
  username: string
  password: string
  role: UserRole
  clientCompanyRuc?: string
}): Promise<AdminUserSummary> {
  const headers = await csrfHeaders()
  headers['Content-Type'] = 'application/json'
  return requestJson<AdminUserSummary>('/api/admin/usuarios', {
    method: 'POST',
    headers,
    body: JSON.stringify(input),
  })
}

export async function updateUserStatusAdmin(userId: number, enabled: boolean): Promise<AdminUserSummary> {
  const headers = await csrfHeaders()
  headers['Content-Type'] = 'application/json'
  return requestJson<AdminUserSummary>(`/api/admin/usuarios/${userId}/estado`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ enabled }),
  })
}

export async function assignOperatorCompany(userId: number, companyRuc: string): Promise<AdminUserSummary> {
  const headers = await csrfHeaders()
  headers['Content-Type'] = 'application/json'
  return requestJson<AdminUserSummary>('/api/admin/asignaciones', {
    method: 'POST',
    headers,
    body: JSON.stringify({ userId, companyRuc }),
  })
}

export async function unassignOperatorCompany(userId: number, companyRuc: string): Promise<AdminUserSummary> {
  const headers = await csrfHeaders()
  headers['Content-Type'] = 'application/json'
  return requestJson<AdminUserSummary>('/api/admin/asignaciones', {
    method: 'DELETE',
    headers,
    body: JSON.stringify({ userId, companyRuc }),
  })
}

export function getClientPortalSummary(periodo?: string): Promise<ClientPortalSummary> {
  return requestJson<ClientPortalSummary>(`/api/portal/resumen${buildQuery({ periodo })}`)
}

export function getClientReportDownloadUrl(periodo?: string): string {
  return apiUrl(`/api/portal/reporte.csv${buildQuery({ periodo })}`)
}

export function getVoucherReportUrl(params: { empresaRuc?: string; periodo?: string } = {}): string {
  return apiUrl(`/api/reportes/comprobantes.csv${buildQuery(params)}`)
}

export function getDeclarationReportUrl(empresaRuc?: string): string {
  return apiUrl(`/api/reportes/declaraciones.csv${buildQuery({ empresaRuc })}`)
}

export function getImportBatchCsvUrl(batchId: number): string {
  return apiUrl(`/api/importaciones/${batchId}/csv`)
}

export function getHealth(): Promise<{ status: string; service: string }> {
  return requestJson<{ status: string; service: string }>('/api/health')
}

export function getServiceRequests(status?: string): Promise<ServiceRequest[]> {
  return requestJson<ServiceRequest[]>(`/api/solicitudes${buildQuery({ estado: status })}`)
}

export async function createServiceRequest(input: {
  companyRuc: string
  subject: string
  message: string
}): Promise<ServiceRequest> {
  const headers = await csrfHeaders()
  headers['Content-Type'] = 'application/json'
  return requestJson<ServiceRequest>('/api/solicitudes', {
    method: 'POST',
    headers,
    body: JSON.stringify(input),
  })
}

export async function respondServiceRequest(
  id: number,
  input: { response: string; status?: string },
): Promise<ServiceRequest> {
  const headers = await csrfHeaders()
  headers['Content-Type'] = 'application/json'
  return requestJson<ServiceRequest>(`/api/solicitudes/${id}/respuesta`, {
    method: 'POST',
    headers,
    body: JSON.stringify(input),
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
