export interface ModalScope {
  id: string
  parent: ModalScope | null
  opener: HTMLElement | null
  element: HTMLDivElement | null
}

const layers: ModalScope[] = []
const background = new Map<HTMLElement, { inert: boolean; hidden: string | null }>()
let originalOverflow = ''
let observer: MutationObserver | null = null

export function scopeRoots(scope: ModalScope): HTMLElement[] {
  return [
    scope.element,
    ...document.querySelectorAll<HTMLElement>(`[data-modal-owner="${scope.id}"]`),
    ...(isTopModal(scope)
      ? document.querySelectorAll<HTMLElement>('[data-modal-independent]')
      : []),
  ].filter((element): element is HTMLElement => !!element)
}

export function activeModal() {
  return layers.at(-1)
}

export function isRegisteredModal(id: string) {
  return layers.some((scope) => scope.id === id)
}

export function isTopModal(scope: ModalScope) {
  return layers.at(-1) === scope
}

export function containsFocus(scope: ModalScope, target: Node | null) {
  return !!target && scopeRoots(scope).some((root) => root.contains(target))
}

function restore(element: HTMLElement, state: { inert: boolean; hidden: string | null }) {
  element.toggleAttribute('inert', state.inert)
  if (state.hidden === null) element.removeAttribute('aria-hidden')
  else element.setAttribute('aria-hidden', state.hidden)
}

export function syncModalLayers() {
  const top = layers.at(-1)
  layers.forEach((scope, index) => {
    if (scope.element) scope.element.style.zIndex = String(100 + index * 10)
    scopeRoots(scope)
      .slice(1)
      .forEach((root) => {
        if (!root.hasAttribute('data-modal-independent'))
          root.style.zIndex = String(101 + index * 10)
      })
    if (scope !== top)
      scopeRoots(scope).forEach((root) => {
        root
          .querySelectorAll<HTMLElement>('[popover][data-modal-popover-open="true"]')
          .forEach((popover) => popover.hidePopover?.())
      })
  })
  const allowed = top ? scopeRoots(top) : []
  for (const child of document.body.children) {
    if (!(child instanceof HTMLElement) || child.matches('script, style, [data-sonner-toaster]'))
      continue
    const active = allowed.some((root) => child === root || child.contains(root))
    if (top && !active) {
      if (!background.has(child))
        background.set(child, {
          inert: child.hasAttribute('inert'),
          hidden: child.getAttribute('aria-hidden'),
        })
      child.setAttribute('inert', '')
      child.setAttribute('aria-hidden', 'true')
    } else if (background.has(child)) {
      restore(child, background.get(child)!)
      background.delete(child)
    }
  }
  if (!top) {
    for (const [element, state] of background) restore(element, state)
    background.clear()
  }
}

export function registerModal(scope: ModalScope) {
  if (!layers.length) {
    originalOverflow = document.body.style.overflow
    observer = new MutationObserver(syncModalLayers)
    observer.observe(document.body, { childList: true, subtree: true })
  }
  const descendant = layers.findIndex((candidate) => {
    for (let parent = candidate.parent; parent; parent = parent.parent)
      if (parent === scope) return true
    return false
  })
  if (descendant === -1) layers.push(scope)
  else layers.splice(descendant, 0, scope)
  document.body.style.overflow = 'hidden'
  syncModalLayers()
  return () => {
    const wasTop = isTopModal(scope)
    const index = layers.indexOf(scope)
    if (index !== -1) layers.splice(index, 1)
    if (!layers.length) {
      observer?.disconnect()
      observer = null
      document.body.style.overflow = originalOverflow
    }
    syncModalLayers()
    return wasTop
  }
}
