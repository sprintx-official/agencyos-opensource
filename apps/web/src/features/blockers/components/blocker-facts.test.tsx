// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { BlockerInfo } from '../types'
import { BlockerFacts } from './blocker-facts'

vi.mock('@/shared/components/user-avatar', () => ({ UserAvatar: () => null }))
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
let root: Root
const blocker: BlockerInfo = {
  id: 'blocker-1',
  title: 'Review blocked',
  blockerFrom: null,
  description: null,
  status: 'PENDING',
  dueDate: null,
  assignedToId: 'user-1',
  assignedById: 'user-1',
  projectId: null,
  accountId: null,
  deliverableId: null,
  resolvedAt: null,
  createdAt: '2026-10-08T00:00:00Z',
  updatedAt: '2026-10-08T00:00:00Z',
}
beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 9, 8, 12))
  root = createRoot(document.body.appendChild(document.createElement('div')))
})
afterEach(() => {
  act(() => root.unmount())
  document.body.replaceChildren()
  vi.useRealTimers()
})
function dueButton() {
  return [...document.querySelectorAll('button')].find((button) =>
    button.textContent?.includes('Due date'),
  )!
}
describe('blocker due date', () => {
  it('opens the shared calendar and saves without invoking the browser picker', () => {
    const changed = vi.fn()
    act(() =>
      root.render(<BlockerFacts blocker={blocker} users={[]} onFieldChange={changed} canEdit />),
    )
    const native = vi.fn()
    Object.defineProperty(document.querySelector('input'), 'showPicker', { value: native })
    act(() => dueButton().click())
    expect(native).not.toHaveBeenCalled()
    expect(document.querySelector('[data-date-time-picker-panel]')).not.toBeNull()
    act(() => document.querySelector<HTMLButtonElement>('[aria-label="October 12, 2026"]')!.click())
    expect(changed).toHaveBeenCalledExactlyOnceWith('dueDate', '2026-10-12')
  })
  it('keeps read-only blocker dates closed', () => {
    act(() =>
      root.render(
        <BlockerFacts blocker={blocker} users={[]} onFieldChange={vi.fn()} canEdit={false} />,
      ),
    )
    act(() => dueButton().click())
    expect(document.querySelector('[data-date-time-picker-panel]')).toBeNull()
  })
})
