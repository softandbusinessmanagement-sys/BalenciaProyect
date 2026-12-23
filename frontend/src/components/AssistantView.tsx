import { useState } from 'react'
import type { FormEvent } from 'react'
import { Sparkles } from 'lucide-react'
import { askAssistant } from '../api'
import type { AssistantResponse, Company } from '../api'
import { currentPeriod } from '../lib/periods'
import { PanelHeader } from './PanelHeader'

export function AssistantView({ companies }: { companies: Company[] }) {
  const [company, setCompany] = useState(companies[0]?.ruc ?? '')
  const [period, setPeriod] = useState(() => currentPeriod())
  const [question, setQuestion] = useState('')
  const [askedQuestion, setAskedQuestion] = useState('')
  const [result, setResult] = useState<AssistantResponse | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const effectiveCompany = company || companies[0]?.ruc || ''

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!effectiveCompany || !question.trim()) {
      setError('Selecciona una empresa y escribe una consulta.')
      return
    }
    setBusy(true)
    setError('')
    setAskedQuestion(question.trim())
    setResult(null)
    try {
      const response = await askAssistant(effectiveCompany, period, question.trim())
      setResult(response)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo consultar a Gemini.')
    } finally {
      setBusy(false)
    }
  }

  return (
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
          onClick={() => setQuestion('Resume las observaciones y errores detectados en este período y qué sustento debería revisar el contador.')}
        >
          Explicar observaciones del período
        </button>
        <button
          type="button"
          className="preset-chip"
          onClick={() => setQuestion('¿Qué comprobantes presentan diferencia aritmética o emisión fuera del período y cuál es su impacto operativo?')}
        >
          Revisar discrepancias de importes y fechas
        </button>
      </div>
      <form className="assistant-form" onSubmit={(event) => void handleSubmit(event)}>
        <div className="assistant-fields">
          <label>
            Empresa autorizada
            <select
              value={effectiveCompany}
              onChange={(event) => {
                setCompany(event.target.value)
                setAskedQuestion('')
                setResult(null)
              }}
              required
            >
              {companies.map((item) => (
                <option key={item.ruc} value={item.ruc}>{item.name} ({item.ruc})</option>
              ))}
            </select>
          </label>
          <label>
            Período (opcional)
            <input
              value={period}
              onChange={(event) => {
                setPeriod(event.target.value)
                setAskedQuestion('')
                setResult(null)
              }}
              placeholder="AAAA-MM"
              pattern="[0-9]{4}-(0[1-9]|1[0-2])"
            />
          </label>
        </div>
        <label>
          Pregunta para revisión contable
          <textarea
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            maxLength={1200}
            rows={4}
            placeholder="Por ejemplo: explica las observaciones registradas para este período y qué evidencia conviene solicitar."
            required
          />
        </label>
        <p className="assistant-privacy">
          Privacidad y control: se envían únicamente tu consulta y hasta 10 comprobantes resumidos de la empresa seleccionada (`store: false`). No se envían archivos originales ni credenciales.
        </p>
        <button className="primary-button" type="submit" disabled={busy || !companies.length}>
          <Sparkles size={16} /> {busy ? 'Consultando a Gemini…' : 'Consultar asistente IA'}
        </button>
        {error && <p className="form-error" role="alert">{error}</p>}
      </form>
      {result && (
        <div className="assistant-conversation" aria-live="polite">
          <div className="assistant-user-message">{askedQuestion}</div>
          <div className="assistant-response-row">
            <span className="assistant-bot-mark"><Sparkles size={15} /></span>
            <div className="assistant-answer">
              <div className="assistant-answer-heading">
                <strong>Respuesta orientativa</strong>
                <span>Modelo: {result.model}</span>
              </div>
              <p>{result.answer}</p>
              <small>{result.contextNotice} Requiere revisión humana.</small>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
