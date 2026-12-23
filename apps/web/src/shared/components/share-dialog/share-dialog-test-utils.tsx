import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ShareCandidate, SharePerson, RoleOption } from './share-dialog-types'

export const people: SharePerson[] = [
  { id: 's1', userId: 'u1', name: 'Henry Brooks', level: 'EDIT' },
  { id: 's2', userId: 'u6', name: 'Adam Malik', level: 'EDIT', locked: true },
]
export const candidates: ShareCandidate[] = [
  { id: 'u3', firstName: 'Zara', lastName: 'Kerr', email: 'zara@example.com' },
  { id: 'u1', firstName: 'Henry', lastName: 'Brooks' },
  { id: 'u6', firstName: 'Adam', lastName: 'Malik' },
  { id: 'u9', firstName: 'Inactive', lastName: 'User', status: 'INACTIVE' },
]
export const levels: RoleOption[] = [
  { value: 'VIEW', label: 'View' },
  { value: 'EDIT', label: 'Edit' },
]

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })

export function render(ui: React.ReactElement) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  act(() => root.render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>))
  return {
    unmount: () => {
      act(() => root.unmount())
      container.remove()
    },
  }
}

export const panel = () => document.querySelector('[role="dialog"]') as HTMLElement | null
export const candidateRows = () => panel()?.querySelectorAll('[data-candidate-row]') ?? []
export const toggle = (label: string) =>
  panel()?.querySelector(`[aria-label="${label}"]`) as HTMLButtonElement | null

export function typeSearch(value: string) {
  const input = panel()?.querySelector('input[aria-label="Search people"]') as HTMLInputElement
  act(() => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
    setter?.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

export function pickLevel(name: string, label: string) {
  const trigger = panel()?.querySelector(
    `[aria-label="Access level for ${name}"]`,
  ) as HTMLButtonElement
  act(() => trigger.click())
  const item = [...document.querySelectorAll('[role="menuitemradio"]')].find(
    (el) => el.textContent === label,
  ) as HTMLButtonElement
  act(() => item.click())
}

export const noop = () => undefined
const nativeMatches = Element.prototype.matches

export function stubPopoverApi() {
  Element.prototype.matches = function matches(selector: string) {
    if (selector === ':popover-open') return this.hasAttribute('data-test-popover-open')
    return nativeMatches.call(this, selector)
  }
  HTMLElement.prototype.showPopover = function showPopover() {
    this.setAttribute('data-test-popover-open', '')
  }
  HTMLElement.prototype.hidePopover = function hidePopover() {
    this.removeAttribute('data-test-popover-open')
  }
}

export function restorePopoverApi() {
  Element.prototype.matches = nativeMatches
}

export function removeDialogs() {
  document.querySelectorAll('[role="dialog"]').forEach((el) => el.remove())
}
