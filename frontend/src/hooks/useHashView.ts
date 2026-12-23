import { useCallback, useEffect, useState } from 'react'

function readHash<T extends string>(allowed: readonly T[], fallback: T): T {
  const raw = window.location.hash.replace(/^#\/?/, '')
  return (allowed as readonly string[]).includes(raw) ? (raw as T) : fallback
}

/**
 * Mantiene la vista activa sincronizada con el hash de la URL.
 * Permite enlaces directos (#declaraciones) y los botones atrás/adelante del navegador.
 */
export function useHashView<T extends string>(allowed: readonly T[], fallback: T) {
  const allowedKey = allowed.join('|')
  const [view, setViewState] = useState<T>(() => readHash(allowed, fallback))

  const setView = useCallback((next: T) => {
    setViewState(next)
    if (window.location.hash !== `#${next}`) {
      window.history.pushState(null, '', `#${next}`)
    }
  }, [])

  useEffect(() => {
    const sync = () => setViewState(readHash(allowed, fallback))
    window.addEventListener('hashchange', sync)
    window.addEventListener('popstate', sync)
    return () => {
      window.removeEventListener('hashchange', sync)
      window.removeEventListener('popstate', sync)
    }
    // allowedKey resume la lista permitida sin depender de la identidad del arreglo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allowedKey, fallback])

  // Si el rol cambia y la vista deja de estar permitida, se muestra el fallback sin un render extra.
  const effectiveView = allowed.includes(view) ? view : fallback

  return [effectiveView, setView] as const
}
