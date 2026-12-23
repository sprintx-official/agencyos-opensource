// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ClickToEditDate } from './task-property-editors'
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
let root: Root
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

describe('task property date editor', () => {
  it('opens the shared calendar from the visible button and saves a selection', () => {
    const changed = vi.fn()
    act(() => root.render(<ClickToEditDate value={null} onChange={changed} />))
    const native = vi.fn()
    Object.defineProperty(document.querySelector('input'), 'showPicker', { value: native })
    act(() => document.querySelector('button')!.click())
    expect(native).not.toHaveBeenCalled()
    expect(document.querySelector('[data-date-time-picker-panel]')).not.toBeNull()
    act(() => document.querySelector<HTMLButtonElement>('[aria-label="October 12, 2026"]')!.click())
    expect(changed).toHaveBeenCalledExactlyOnceWith('2026-10-12')
    expect(document.querySelector('[data-date-time-picker-panel]')).toBeNull()
  })

  it('keeps disabled properties closed', () => {
    act(() => root.render(<ClickToEditDate value={null} onChange={vi.fn()} disabled />))
    act(() => document.querySelector('button')!.click())
    expect(document.querySelector('[data-date-time-picker-panel]')).toBeNull()
  })
})
