import type { ReactNode } from 'react'

export function Metric({
  icon,
  color,
  label,
  value,
  note,
}: {
  icon: ReactNode
  color: string
  label: string
  value: number
  note: string
}) {
  return (
    <article>
      <div className={`metric-icon ${color}`}>{icon}</div>
      <div><span>{label}</span><strong className="num-col">{value}</strong><small>{note}</small></div>
    </article>
  )
}
