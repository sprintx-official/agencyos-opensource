import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { syncModalLayers, type ModalScope } from './modal-layer'

export function ModalPortalScope({
  scope,
  children,
  onEscape,
  restoreFocus,
}: {
  scope: ModalScope
  children: ReactNode
  onEscape?: () => void
  restoreFocus: HTMLElement | null
}) {
  const root = useRef<HTMLDivElement>(null)
  const previousFocus = useRef(restoreFocus)
  const escapeRef = useRef(onEscape)
  escapeRef.current = onEscape
  useLayoutEffect(() => {
    const element = root.current
    const focusTarget = previousFocus.current
    const dismiss = (event: Event) => {
      if (!escapeRef.current) return
      event.preventDefault()
      escapeRef.current()
    }
    element?.addEventListener('modal-escape', dismiss)
    syncModalLayers()
    return () => {
      const restore = element?.contains(document.activeElement)
      element?.removeEventListener('modal-escape', dismiss)
      queueMicrotask(() => {
        syncModalLayers()
        if (
          restore &&
          !element?.isConnected &&
          focusTarget?.isConnected &&
          !focusTarget.closest('[inert]')
        )
          focusTarget.focus({ preventScroll: true })
      })
    }
  }, [scope])
  return (
    <div
      ref={root}
      data-modal-owner={scope.id}
      className="modal-owned-portal"
      onKeyDown={(event) => {
        if (event.key === 'Escape' && !event.defaultPrevented && onEscape) {
          event.preventDefault()
          event.stopPropagation()
          onEscape()
        }
      }}
    >
      {children}
    </div>
  )
}
