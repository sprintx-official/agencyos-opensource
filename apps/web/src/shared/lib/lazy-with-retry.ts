import { lazy, type ComponentType, type LazyExoticComponent } from 'react'

const RELOAD_KEY = 'chunk-reload-attempted'

function readFlag(): boolean {
  try {
    return sessionStorage.getItem(RELOAD_KEY) === '1'
  } catch {
    return false
  }
}

function writeFlag(value: boolean) {
  try {
    if (value) sessionStorage.setItem(RELOAD_KEY, '1')
    else sessionStorage.removeItem(RELOAD_KEY)
  } catch {
    // Storage unavailable (private mode, quota); silently skip
  }
}

function isChunkLoadError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err)
  return (
    msg.includes('Failed to fetch dynamically imported module') ||
    msg.includes('Importing a module script failed') ||
    msg.includes('Loading chunk') ||
    msg.includes('error loading dynamically imported module')
  )
}

export function lazyWithRetry<T extends ComponentType<any>>(
  importer: () => Promise<{ default: T }>,
): LazyExoticComponent<T> {
  return lazy(() =>
    importer()
      .then((mod) => {
        writeFlag(false)
        return mod
      })
      .catch((err) => {
        if (!isChunkLoadError(err) || readFlag()) throw err
        writeFlag(true)
        window.location.reload()
        return new Promise<{ default: T }>(() => {})
      }),
  )
}
