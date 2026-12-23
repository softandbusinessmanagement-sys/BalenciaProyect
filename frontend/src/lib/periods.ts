const MONTH_NAMES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
]

/** Período contable actual en formato AAAA-MM. */
export function currentPeriod(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

/** Desplaza un período AAAA-MM una cantidad de meses (positiva o negativa). */
export function shiftPeriod(period: string, months: number): string {
  const [year, month] = period.split('-').map(Number)
  if (!year || !month) return period
  return currentPeriod(new Date(year, month - 1 + months, 1))
}

/** Últimos períodos, del más reciente al más antiguo. */
export function recentPeriods(count = 6, from = new Date()): string[] {
  const base = currentPeriod(from)
  return Array.from({ length: count }, (_, index) => shiftPeriod(base, -index))
}

/** Etiqueta legible: "2026-12" → "diciembre 2026". */
export function periodLabel(period: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(period)
  if (!match) return period
  const month = Number(match[2])
  return `${MONTH_NAMES[month - 1] ?? match[2]} ${match[1]}`
}

/** Une períodos de varias fuentes, sin duplicados y del más reciente al más antiguo. */
export function collectPeriods(...groups: Array<Array<string | undefined>>): string[] {
  const unique = new Set<string>()
  for (const group of groups) {
    for (const period of group) {
      if (period && /^\d{4}-\d{2}$/.test(period)) unique.add(period)
    }
  }
  return [...unique].sort((a, b) => b.localeCompare(a))
}
