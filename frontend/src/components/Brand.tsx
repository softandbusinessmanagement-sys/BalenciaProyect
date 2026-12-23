/**
 * Marca de Balancia: una balanza geométrica dibujada a trazo.
 * Es el mismo símbolo en la barra lateral, el login y la landing para mantener la identidad.
 */
export function BrandMark({ size = 22, className }: { size?: number; className?: string }) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M16 6v19.5M10 26h12M6.5 10.5h19"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M6.5 10.5 3.4 16.4a3.6 3.6 0 0 0 6.2 0l-3.1-5.9ZM25.5 10.5l-3.1 5.9a3.6 3.6 0 0 0 6.2 0l-3.1-5.9Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <circle cx="16" cy="10.5" r="1.6" fill="currentColor" />
    </svg>
  )
}
