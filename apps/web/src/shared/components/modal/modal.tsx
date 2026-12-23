import {
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  type MouseEvent,
  type ReactNode,
  type RefObject,
  type HTMLAttributes,
} from 'react'
import { createPortal } from 'react-dom'
import {
  activeModal,
  containsFocus,
  isRegisteredModal,
  isTopModal,
  registerModal,
  scopeRoots,
  type ModalScope,
} from './modal-layer'
import { ModalScopeContext } from './modal-context'

interface ModalProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'onClose'> {
  open: boolean
  onClose: () => void
  children: ReactNode
  className?: string
  closeOnBackdropClick?: boolean
  closeOnEscape?: boolean
  ariaLabel?: string
  ariaLabelledBy?: string
  ariaDescribedBy?: string
  trapFocus?: boolean
  initialFocusRef?: RefObject<HTMLElement | null>
  unstyled?: boolean
}

const focusable =
  'button:not([disabled]), a[href], input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [contenteditable="true"], [tabindex]:not([tabindex="-1"])'

export function Modal({
  open,
  onClose,
  children,
  className = '',
  closeOnBackdropClick = true,
  closeOnEscape = true,
  ariaLabel,
  ariaLabelledBy,
  ariaDescribedBy,
  trapFocus = true,
  initialFocusRef,
  unstyled = false,
  ...dialogProps
}: ModalProps) {
  const parent = useContext(ModalScopeContext)
  const id = useId()
  const modalRef = useRef<HTMLDivElement>(null)
  const wasOpen = useRef(false)
  const opener = useRef<HTMLElement | null>(null)
  const lastFocused = useRef<HTMLElement | null>(null)
  if (open && !wasOpen.current)
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
  wasOpen.current = open
  const scopeRef = useRef<ModalScope>({ id, parent, opener: null, element: null })
  const options = useRef({
    onClose,
    trapFocus,
    closeOnEscape,
    closeOnBackdropClick,
    initialFocusRef,
  })
  options.current = { onClose, trapFocus, closeOnEscape, closeOnBackdropClick, initialFocusRef }

  useEffect(() => {
    if (!open) return
    const scope = scopeRef.current
    scope.element = modalRef.current
    scope.opener = opener.current
    const previousFocus = opener.current
    const unregister = registerModal(scope)
    if (isTopModal(scope)) {
      if (options.current.initialFocusRef?.current)
        options.current.initialFocusRef.current.focus({ preventScroll: true })
      else if (lastFocused.current?.isConnected && containsFocus(scope, lastFocused.current))
        lastFocused.current.focus({ preventScroll: true })
      else if (!containsFocus(scope, document.activeElement))
        modalRef.current?.focus({ preventScroll: true })
    }
    if (
      document.activeElement instanceof HTMLElement &&
      containsFocus(scope, document.activeElement)
    )
      lastFocused.current = document.activeElement
    const getFocusableElements = () =>
      scopeRoots(scope)
        .flatMap((root) => [
          ...(root.matches(focusable) ? [root] : []),
          ...root.querySelectorAll<HTMLElement>(focusable),
        ])
        .filter(
          (element) =>
            element.tabIndex >= 0 &&
            !element.closest(
              '[inert], [hidden], [aria-hidden="true"], [popover]:not([data-modal-popover-open="true"])',
            ) &&
            element.getClientRects().length > 0,
        )
    const handleFocusIn = (event: FocusEvent) => {
      if (event.target instanceof HTMLElement && containsFocus(scope, event.target))
        lastFocused.current = event.target
      if (!options.current.trapFocus || !isTopModal(scope)) return
      const nextDialog =
        event.target instanceof HTMLElement
          ? event.target.closest<HTMLElement>('[data-modal-id]')
          : null
      if (
        nextDialog &&
        !isRegisteredModal(nextDialog.dataset.modalId!) &&
        !nextDialog.hasAttribute('inert')
      )
        return
      if (event.target instanceof Node && !containsFocus(scope, event.target))
        (getFocusableElements()[0] ?? modalRef.current)?.focus({ preventScroll: true })
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!isTopModal(scope) || event.defaultPrevented || event.isComposing) return
      if (options.current.trapFocus && event.key === 'Tab') {
        const elements = getFocusableElements()
        const first = elements[0],
          last = elements.at(-1)
        const outside = !containsFocus(scope, document.activeElement)
        if (!first) {
          event.preventDefault()
          modalRef.current?.focus()
        } else if (
          event.shiftKey &&
          (outside ||
            document.activeElement === first ||
            document.activeElement === modalRef.current)
        ) {
          event.preventDefault()
          last?.focus()
        } else if (
          !event.shiftKey &&
          (outside ||
            document.activeElement === last ||
            document.activeElement === modalRef.current)
        ) {
          event.preventDefault()
          first.focus()
        }
        return
      }
      if (event.key !== 'Escape' || !options.current.closeOnEscape) return
      if (event.target instanceof Element && event.target.closest('[data-modal-independent]'))
        return
      const roots = scopeRoots(scope)
      if (roots.some((root) => root.querySelector('[data-modal-popover-open="true"]'))) return
      for (const root of roots.slice(1).reverse()) {
        const escape = new Event('modal-escape', { cancelable: true })
        root.dispatchEvent(escape)
        if (escape.defaultPrevented) {
          event.preventDefault()
          return
        }
      }
      event.preventDefault()
      options.current.onClose()
    }
    document.addEventListener('keydown', handleKeyDown)
    document.addEventListener('focusin', handleFocusIn)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.removeEventListener('focusin', handleFocusIn)
      const wasTop = unregister()
      if (!wasTop) return
      let target = previousFocus
      for (
        let ancestor = scope.parent;
        ancestor && (!target?.isConnected || target.closest('[inert]'));
        ancestor = ancestor.parent
      )
        target = ancestor.opener
      if (
        target?.isConnected &&
        !target.closest('[inert], [hidden], [popover]:not([data-modal-popover-open="true"])')
      )
        target.focus({ preventScroll: true })
      else activeModal()?.element?.focus({ preventScroll: true })
    }
  }, [open])

  useLayoutEffect(() => {
    const dialog = modalRef.current
    if (!open || !dialog || ariaLabel || ariaLabelledBy) return
    const nameFromHeading = () => {
      const heading = dialog.querySelector<HTMLElement>('h1, h2, h3, h4, h5, h6')
      if (heading) {
        if (!heading.id) heading.id = `${id}-heading`
        dialog.setAttribute('aria-labelledby', heading.id)
        dialog.removeAttribute('aria-label')
      } else {
        dialog.removeAttribute('aria-labelledby')
        dialog.setAttribute('aria-label', 'Dialog')
      }
    }
    nameFromHeading()
    const observer = new MutationObserver(nameFromHeading)
    observer.observe(dialog, { childList: true, subtree: true })
    return () => observer.disconnect()
  }, [open, ariaLabel, ariaLabelledBy, id])

  if (!open) return null
  const handleMouseDown = (event: MouseEvent<HTMLDivElement>) => {
    if (
      event.target === event.currentTarget &&
      options.current.closeOnBackdropClick &&
      isTopModal(scopeRef.current)
    )
      options.current.onClose()
  }
  return createPortal(
    <ModalScopeContext.Provider value={scopeRef.current}>
      <div
        {...dialogProps}
        data-modal-id={id}
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        aria-describedby={ariaDescribedBy}
        tabIndex={-1}
        className={`${unstyled ? '' : 'modal-dialog'} ${className}`}
        onMouseDown={handleMouseDown}
      >
        {children}
      </div>
    </ModalScopeContext.Provider>,
    document.body,
  )
}
