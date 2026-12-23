import {
  ArrowDownRight,
  ArrowRight,
  BarChart3,
  Building2,
  Check,
  FileCheck2,
  FileSpreadsheet,
  LockKeyhole,
  ShieldCheck,
  Sparkles,
  UsersRound,
} from 'lucide-react'
import type { UserRole } from './api'
import { BrandMark } from './components/Brand'
import './LandingPage.css'

const spaces: Array<{
  role: UserRole
  title: string
  description: string
  icon: typeof ShieldCheck
  action: string
  className: string
}> = [
  {
    role: 'ADMIN',
    title: 'Administrador',
    description: 'Supervisa las empresas, el trabajo del estudio y la actividad del equipo.',
    icon: ShieldCheck,
    action: 'Entrar como administrador',
    className: 'admin-space',
  },
  {
    role: 'OPERATOR',
    title: 'Operador contable',
    description: 'Organiza comprobantes, revisa observaciones y prepara el trabajo contable.',
    icon: FileSpreadsheet,
    action: 'Entrar como operador',
    className: 'operator-space',
  },
  {
    role: 'CLIENT',
    title: 'Cliente empresarial',
    description: 'Accede al espacio de tu empresa y consulta la información autorizada.',
    icon: Building2,
    action: 'Entrar al portal',
    className: 'client-space',
  },
]

function Brand({ inverse = false }: { inverse?: boolean }) {
  return (
    <span className={`brand-lockup${inverse ? ' brand-lockup-inverse' : ''}`}>
      <span className="brand-symbol"><BrandMark size={23} /></span>
      <span className="brand-name">balancia<span>.</span></span>
    </span>
  )
}

function DashboardPreview() {
  return (
    <div className="preview-stage" aria-label="Vista ilustrativa del espacio de trabajo">
      <div className="preview-orbit preview-orbit-one" />
      <div className="preview-orbit preview-orbit-two" />
      <div className="preview-window">
        <div className="preview-sidebar">
          <Brand inverse />
          <span className="preview-nav-item preview-nav-active"><BarChart3 size={15} /> Resumen</span>
          <span className="preview-nav-item"><UsersRound size={15} /> Empresas</span>
          <span className="preview-nav-item"><FileCheck2 size={15} /> Comprobantes</span>
          <span className="preview-nav-item"><Sparkles size={15} /> Asistente IA</span>
          <div className="preview-sidebar-foot"><span /> Acceso protegido</div>
        </div>
        <div className="preview-content">
          <div className="preview-topline">
            <div><span className="preview-kicker">ESPACIO DE TRABAJO</span><strong>Resumen del estudio</strong></div>
            <span className="preview-avatar">A</span>
          </div>
          <div className="preview-stat-grid">
            <div className="preview-stat"><span>Empresas</span><strong><UsersRound size={16} /> Asignadas</strong><small>Información centralizada</small></div>
            <div className="preview-stat"><span>Revisión</span><strong><FileCheck2 size={16} /> Observaciones</strong><small>Atención priorizada</small></div>
          </div>
          <div className="preview-chart">
            <div className="preview-chart-heading"><div><strong>Actividad contable</strong><span>Seguimiento del trabajo</span></div><span className="preview-chart-tag"><span /> En orden</span></div>
            <svg viewBox="0 0 480 126" role="img" aria-label="Gráfico ilustrativo de actividad">
              <defs>
                <linearGradient id="chartFill" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor="#3f75d7" stopOpacity=".22" />
                  <stop offset="100%" stopColor="#3f75d7" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path d="M0 94 C45 82 48 53 94 63 S151 106 198 74 S255 38 291 54 S342 88 379 51 S436 34 480 19 V126 H0Z" fill="url(#chartFill)" />
              <path d="M0 94 C45 82 48 53 94 63 S151 106 198 74 S255 38 291 54 S342 88 379 51 S436 34 480 19" fill="none" stroke="#2f68d8" strokeWidth="3" strokeLinecap="round" />
              <path d="M0 112 H480 M0 72 H480 M0 32 H480" stroke="#edf0f5" strokeDasharray="3 6" />
              <circle cx="379" cy="51" r="5" fill="#fff" stroke="#2f68d8" strokeWidth="3" />
            </svg>
            <div className="preview-months"><span>Documentos</span><span>Revisión</span><span>Declaraciones</span><span>Reportes</span></div>
          </div>
          <div className="preview-bottom">
            <div className="preview-message"><span className="preview-message-icon"><Sparkles size={15} /></span><span><strong>Asistencia inteligente</strong><small>La revisión final siempre está en tus manos.</small></span><Check size={16} /></div>
            <span className="preview-secure"><LockKeyhole size={13} /> Acceso según permisos</span>
          </div>
        </div>
      </div>
      <div className="preview-float preview-float-a"><span className="preview-float-icon"><FileCheck2 size={16} /></span><span><strong>Todo en su lugar</strong><small>Un espacio para cada empresa</small></span><Check size={15} /></div>
      <div className="preview-float preview-float-b"><span className="preview-float-icon preview-float-sparkle"><Sparkles size={17} /></span><span><strong>IA como apoyo</strong><small>Decisiones del contador</small></span></div>
    </div>
  )
}

export default function LandingPage({
  onEnterPortal,
  error,
}: {
  onEnterPortal: (role: UserRole | null) => void
  error?: string
}) {
  return (
    <div className="landing-page">
      <header className="landing-header">
        <a className="landing-brand" href="#inicio" aria-label="Balancia, inicio"><Brand /></a>
        <nav className="landing-nav" aria-label="Navegación de la página">
          <a href="#inicio">Inicio</a>
          <a href="#funciones">Funciones</a>
          <a href="#espacios">Espacios</a>
          <a href="#nosotros">Enfoque</a>
        </nav>
        <button className="landing-login" type="button" onClick={() => onEnterPortal(null)}>
          Iniciar sesión <ArrowRight size={16} />
        </button>
      </header>

      {error && <div className="landing-alert" role="alert">{error}</div>}

      <main>
        <section className="landing-hero" id="inicio">
          <div className="hero-copy">
            <span className="hero-eyebrow"><span className="eyebrow-dot" /> GESTIÓN CONTABLE, MÁS CONECTADA</span>
            <h1>Todo el trabajo contable.<br /><span>En equilibrio.</span></h1>
            <p className="hero-lede">BALANCIA conecta al estudio contable con las empresas que atiende: centraliza la información, ordena el trabajo y ayuda a detectar lo que requiere atención.</p>
            <div className="hero-actions">
              <a className="hero-primary" href="#espacios">Encuentra tu espacio <ArrowRight size={17} /></a>
              <a className="hero-secondary" href="#funciones"><span className="play-indicator"><ArrowDownRight size={16} /></span> Conoce la plataforma</a>
            </div>
            <div className="hero-assurance"><ShieldCheck size={16} /><span>Información organizada, acceso por permisos y revisión profesional.</span></div>
          </div>
          <DashboardPreview />
          <div className="hero-scroll" aria-hidden="true"><span /> Gestión clara, de principio a fin</div>
        </section>

        <section className="trust-strip" aria-label="Principios de BALANCIA">
          <div><span className="trust-icon"><LockKeyhole size={18} /></span><span><strong>Acceso responsable</strong><small>Información según permisos</small></span></div>
          <div><span className="trust-icon"><FileCheck2 size={18} /></span><span><strong>Validaciones útiles</strong><small>Observaciones visibles</small></span></div>
          <div><span className="trust-icon"><UsersRound size={18} /></span><span><strong>Trabajo conectado</strong><small>Estudio y empresas</small></span></div>
          <div><span className="trust-icon"><Sparkles size={18} /></span><span><strong>IA como apoyo</strong><small>Criterio humano primero</small></span></div>
        </section>

        <section className="spaces-section landing-section" id="espacios">
          <div className="section-heading">
            <div><span className="section-eyebrow">UN ESPACIO PARA CADA ROL</span><h2>¿Desde dónde trabajas hoy?</h2></div>
            <p>Elige tu portal para continuar. Tus permisos y la información disponible se verifican con tu cuenta.</p>
          </div>
          <div className="space-grid">
            {spaces.map(({ role, title, description, icon: Icon, action, className }) => (
              <article className={`space-card ${className}`} key={role}>
                <span className="space-icon"><Icon size={22} strokeWidth={1.8} /></span>
                <span className="space-index">{role === 'ADMIN' ? '01' : role === 'OPERATOR' ? '02' : '03'}</span>
                <h3>{title}</h3>
                <p>{description}</p>
                <button type="button" onClick={() => onEnterPortal(role)}>{action}<ArrowRight size={16} /></button>
              </article>
            ))}
          </div>
          <p className="spaces-note"><LockKeyhole size={14} /> Seleccionar un espacio no cambia tu rol ni amplía tus permisos.</p>
        </section>

        <section className="functions-section landing-section" id="funciones">
          <div className="section-heading">
            <div><span className="section-eyebrow">MENOS DISPERSIÓN, MÁS CLARIDAD</span><h2>El trabajo, conectado de verdad.</h2></div>
            <p>Herramientas para organizar el flujo entre el estudio contable y sus clientes, con visibilidad sobre cada etapa.</p>
          </div>
          <div className="function-grid">
            <article className="function-card function-card-featured">
              <span className="function-icon"><UsersRound size={20} /></span><span className="function-count">01 / ORGANIZAR</span>
              <h3>Empresas en un mismo lugar</h3><p>Consulta las empresas vinculadas a tu cuenta y encuentra su información autorizada sin depender de archivos dispersos.</p>
              <span className="function-arrow"><ArrowRight size={17} /></span>
            </article>
            <article className="function-card">
              <span className="function-icon"><FileSpreadsheet size={20} /></span><span className="function-count">02 / PROCESAR</span>
              <h3>Comprobantes y validaciones</h3><p>Importa registros CSV, revisa los comprobantes y da seguimiento a las observaciones que necesitan atención.</p>
              <span className="function-arrow"><ArrowRight size={17} /></span>
            </article>
            <article className="function-card">
              <span className="function-icon"><FileCheck2 size={20} /></span><span className="function-count">03 / SUPERVISAR</span>
              <h3>Seguimiento y trazabilidad</h3><p>Consulta el estado de las declaraciones y, para el administrador, la actividad registrada del equipo.</p>
              <span className="function-arrow"><ArrowRight size={17} /></span>
            </article>
            <article className="function-card">
              <span className="function-icon"><Sparkles size={20} /></span><span className="function-count">04 / ASISTIR</span>
              <h3>Inteligencia artificial con criterio</h3><p>Recibe apoyo para revisar información; la interpretación y decisión final siguen en manos del profesional.</p>
              <span className="function-arrow"><ArrowRight size={17} /></span>
            </article>
          </div>
        </section>

        <section className="approach-section" id="nosotros">
          <div className="approach-mark"><BrandMark size={26} /></div>
          <div><span className="section-eyebrow">LA TECNOLOGÍA ACOMPAÑA</span><h2>Automatizar lo repetitivo.<br />Conservar el criterio profesional.</h2></div>
          <p>BALANCIA ayuda a centralizar, validar y supervisar la información contable. La IA orienta; el contador revisa y decide.</p>
          <button type="button" onClick={() => onEnterPortal(null)}>Acceder a BALANCIA <ArrowRight size={16} /></button>
        </section>
      </main>

      <footer className="landing-footer">
        <a className="landing-brand" href="#inicio" aria-label="Balancia, volver al inicio"><Brand /></a>
        <span>Gestión contable y tributaria, en equilibrio.</span>
        <a href="#espacios">Acceder a mi espacio <ArrowRight size={14} /></a>
        <small>© BALANCIA · Tu información, con el cuidado que merece.</small>
      </footer>
    </div>
  )
}
