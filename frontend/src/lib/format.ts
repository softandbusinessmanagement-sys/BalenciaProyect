export function formatCurrency(value: number, currency = 'PEN'): string {
  return new Intl.NumberFormat('es-PE', { style: 'currency', currency }).format(value)
}

export function formatDate(iso: string): string {
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleDateString('es-PE')
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleString('es-PE')
}

export type StatusTone = 'ok' | 'pending' | 'danger'

const POSITIVE_STATUSES = ['AL DÍA', 'ACTIVA', 'ACTIVO', 'VIGENTE', 'VINCULADA', 'APROBADA', 'PRESENTADA', 'VALIDADO', 'RESUELTA']
const NEGATIVE_STATUSES = ['INACTIVA', 'INACTIVO', 'RECHAZADA', 'CON_ERROR', 'DESACTIVADA', 'ANULADA']

export function statusTone(status?: string): StatusTone {
  const normalized = (status ?? '').trim().toUpperCase()
  if (POSITIVE_STATUSES.includes(normalized)) return 'ok'
  if (NEGATIVE_STATUSES.includes(normalized)) return 'danger'
  return 'pending'
}

export function initials(value: string): string {
  const cleaned = value.replace(/[._-]+/g, ' ').trim()
  const parts = cleaned.split(/\s+/)
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase()
  return cleaned.slice(0, 2).toUpperCase()
}
