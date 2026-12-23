import {
  Activity,
  BarChart3,
  Bell,
  Building2,
  CalendarDays,
  ContactRound,
  FileCheck2,
  FileText,
  Files,
  LayoutDashboard,
  Link2,
  MessageSquareText,
  ReceiptText,
  Settings,
  ShoppingCart,
  Sparkles,
  Users,
} from 'lucide-react'
import type { UserRole } from './api'

export type ViewId =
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

export const viewLabels: Record<ViewId, string> = {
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

export const viewIcons = {
  resumen: LayoutDashboard,
  empresas: Building2,
  compras: ShoppingCart,
  ventas: ReceiptText,
  comprobantes: FileCheck2,
  declaraciones: FileText,
  usuarios: Users,
  clientes: ContactRound,
  asignaciones: Link2,
  auditoria: Activity,
  calendario: CalendarDays,
  reportes: BarChart3,
  asistente: Sparkles,
  alertas: Bell,
  documentos: Files,
  solicitudes: MessageSquareText,
  configuracion: Settings,
}

export const navGroups: Array<{ label: string; views: ViewId[] }> = [
  { label: 'Trabajo', views: ['resumen', 'empresas', 'comprobantes', 'compras', 'ventas', 'declaraciones', 'calendario'] },
  { label: 'Gestión', views: ['usuarios', 'clientes', 'asignaciones', 'auditoria'] },
  { label: 'Herramientas', views: ['asistente', 'alertas', 'reportes', 'documentos', 'solicitudes', 'configuracion'] },
]

export const roleLabels: Record<UserRole, string> = {
  ADMIN: 'Administrador',
  OPERATOR: 'Operador contable',
  CLIENT: 'Cliente empresarial',
}

const unavailableViews = new Set<ViewId>(['calendario'])

export function isUnavailableView(view: ViewId, role: UserRole): boolean {
  return unavailableViews.has(view) && role !== 'CLIENT'
}

export function unavailableViewReason(view: ViewId): string {
  if (view === 'calendario') return 'El calendario interno requiere fechas de vencimiento verificadas por el servidor.'
  return 'Este módulo todavía no está disponible.'
}
