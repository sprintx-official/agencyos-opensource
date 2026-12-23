// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ReactNode } from 'react'
import { ClickupDateTimePicker } from './clickup-date-time-picker'

vi.mock('@/shared/components/popover/popover', () => ({
  Popover: ({ open, children }: { open: boolean; children: ReactNode }) =>
    open ? <div data-testid="popover">{children}</div> : null,
}))
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const roots: Root[] = []

function renderPicker(onChange = vi.fn(), value: string | null = null) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)
  act(() => root.render(<ClickupDateTimePicker value={value} onChange={onChange} />))
  return { container, onChange }
}

function clickButton(container: ParentNode, label: string) {
  const button = [...container.querySelectorAll('button')].find((candidate) =>
    candidate.textContent?.trim().startsWith(label),
  )
  expect(button).toBeTruthy()
  act(() => button?.click())
}

function changeSelect(container: ParentNode, label: string, optionLabel: string) {
  const trigger = container.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)
  expect(trigger).toBeTruthy()
  act(() => trigger?.click())
  const option = [
    ...container.querySelectorAll<HTMLButtonElement>('[data-testid="popover"] button'),
  ].find((candidate) => candidate.textContent?.replace('✓', '').trim() === optionLabel)
  expect(option).toBeTruthy()
  act(() => option?.click())
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 7, 20, 15, 40, 0, 0))
})

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
  vi.useRealTimers()
})

describe('ClickupDateTimePicker', () => {
  it('opens a compact picker with all quick reminder choices', () => {
    const { container } = renderPicker()

    clickButton(container, 'Choose date and time')

    expect(document.body.textContent).toContain('In 20 minutes')
    expect(document.body.textContent).toContain('In 2 hours')
    expect(document.body.textContent).toContain('Tomorrow')
    expect(document.body.textContent).toContain('Next week')
  })

  it('renders the picker outside overflow ancestors', () => {
    const { container } = renderPicker()
    clickButton(container, 'Choose date and time')

    expect(document.querySelector('[data-date-time-picker-panel]')?.parentElement).toBe(
      document.body,
    )
  })

  it('emits the selected quick reminder as an ISO timestamp and closes', () => {
    const { container, onChange } = renderPicker()
    clickButton(container, 'Choose date and time')

    clickButton(document, 'In 20 minutes')

    expect(onChange).toHaveBeenCalledWith(new Date(2026, 7, 20, 16, 0).toISOString())
    expect(document.querySelector('[role="dialog"]')).toBeNull()
  })

  it('combines a selected calendar day with custom 12-hour time controls', () => {
    const initial = new Date(2026, 7, 20, 15, 40).toISOString()
    const { container, onChange } = renderPicker(vi.fn(), initial)
    clickButton(
      container,
      new Date(initial).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }),
    )

    const day = document.querySelector<HTMLButtonElement>('[aria-label="August 25, 2026"]')
    expect(day).toBeTruthy()
    act(() => day?.click())
    expect(document.querySelector<HTMLInputElement>('input[aria-label="Date"]')?.value).toBe(
      '2026-08-25',
    )
    changeSelect(document, 'Hour', '4')
    changeSelect(document, 'Minute', '30')
    changeSelect(document, 'Period', 'PM')

    expect(onChange).toHaveBeenLastCalledWith(new Date(2026, 7, 25, 16, 30).toISOString())
    expect(document.querySelector('[role="dialog"]')).not.toBeNull()
  })

  it('closes when Escape is pressed', () => {
    const { container } = renderPicker()
    clickButton(container, 'Choose date and time')

    act(() => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })))

    expect(document.querySelector('[role="dialog"]')).toBeNull()
  })
})
