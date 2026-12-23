import { ChevronRight } from 'lucide-react'

export function PanelHeader({
  title,
  subtitle,
  action,
}: {
  title: string
  subtitle: string
  action?: () => void
}) {
  return (
    <div className="panel-header">
      <div><h2>{title}</h2><p>{subtitle}</p></div>
      {action && (
        <button className="secondary-button" type="button" onClick={action}>
          Ver cartera completa <ChevronRight size={16} />
        </button>
      )}
    </div>
  )
}
