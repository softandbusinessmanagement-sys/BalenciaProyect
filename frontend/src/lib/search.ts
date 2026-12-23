/** Normaliza texto para búsquedas: minúsculas y sin tildes. */
export function normalize(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}

/**
 * Búsqueda por tokens: cada palabra de la consulta debe aparecer en el texto.
 * Así "factura 2026-12" encuentra "FACTURA F001-123 · 2026-12".
 */
export function matchesQuery(haystack: string, query: string): boolean {
  const tokens = normalize(query).trim().split(/\s+/).filter(Boolean)
  if (tokens.length === 0) return true
  const normalizedHaystack = normalize(haystack)
  return tokens.every((token) => normalizedHaystack.includes(token))
}
