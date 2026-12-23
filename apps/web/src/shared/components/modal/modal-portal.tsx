import { useCallback, useContext, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { ModalScopeContext } from './modal-context'
import { ModalPortalScope } from './modal-portal-scope'

export function useModalPortal(onEscape?: () => void) {
  const scope = useContext(ModalScopeContext)
  return useCallback(
    (children: ReactNode, container: Element | DocumentFragment, key?: string | null) => {
      return createPortal(
        scope && container === document.body ? (
          <ModalPortalScope
            scope={scope}
            onEscape={onEscape}
            restoreFocus={
              document.activeElement instanceof HTMLElement ? document.activeElement : null
            }
          >
            {children}
          </ModalPortalScope>
        ) : (
          children
        ),
        container,
        key,
      )
    },
    [scope, onEscape],
  )
}
