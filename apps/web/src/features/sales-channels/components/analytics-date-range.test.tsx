// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { AnalyticsDateRange } from '../sales-channel-analytics'

const toastError = vi.hoisted(() => vi.fn())

vi.mock('sonner', () => ({ toast: { error: toastError } }))

import { AnalyticsDateRangeControl } from './analytics-date-range'

const roots: Root[] = []

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
  toastError.mockReset()
})

describe('AnalyticsDateRangeControl', () => {
  it('offers preset, all-time, and custom choices', () => {
    const { container } = renderControl()

    expect(buttonLabels(container)).toEqual([
      'Last 7d',
      'Last 30d',
      'Last 90d',
      'All time',
      'Custom',
    ])
  })

  it('changes to an unbounded all-time range', () => {
    const onChange = vi.fn()
    const { container } = renderControl(onChange)

    clickButton(container, 'All time')

    expect(onChange).toHaveBeenCalledWith({ preset: 'all', startDate: '', endDate: '' })
  })

  it('applies a valid custom range', () => {
    const onChange = vi.fn()
    const { container } = renderControl(onChange)
    clickButton(container, 'Custom')
    const inputs = container.querySelectorAll<HTMLInputElement>('input[type="date"]')

    changeInput(inputs[0], '2026-01-02')
    changeInput(inputs[1], '2026-03-04')
    clickButton(container, 'Apply')

    expect(onChange).toHaveBeenCalledWith({
      preset: 'custom',
      startDate: '2026-01-02',
      endDate: '2026-03-04',
    })
    expect(toastError).not.toHaveBeenCalled()
  })

  it.each([
    ['', '2026-03-04'],
    ['2026-03-05', '2026-03-04'],
  ])('rejects an invalid custom range from %s to %s', (startDate, endDate) => {
    const onChange = vi.fn()
    const { container } = renderControl(onChange)
    clickButton(container, 'Custom')
    const inputs = container.querySelectorAll<HTMLInputElement>('input[type="date"]')

    changeInput(inputs[0], startDate)
    changeInput(inputs[1], endDate)
    clickButton(container, 'Apply')

    expect(onChange).not.toHaveBeenCalled()
    expect(toastError).toHaveBeenCalledWith('Select a valid date range')
  })
})

function renderControl(onChange = vi.fn()) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)
  const range: AnalyticsDateRange = {
    preset: '30d',
    startDate: '2026-07-21',
    endDate: '2026-08-19',
  }

  act(() => root.render(<AnalyticsDateRangeControl range={range} onChange={onChange} />))
  return { container }
}

function buttonLabels(container: HTMLElement): string[] {
  return Array.from(container.querySelectorAll('button')).map((button) => button.textContent ?? '')
}

function clickButton(container: HTMLElement, label: string) {
  const button = Array.from(container.querySelectorAll('button')).find(
    (candidate) => candidate.textContent === label,
  )
  if (!button) throw new Error(`Button not found: ${label}`)
  act(() => button.click())
}

function changeInput(input: HTMLInputElement | undefined, value: string) {
  if (!input) throw new Error('Date input not found')
  act(() => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
    setter?.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
    input.dispatchEvent(new Event('change', { bubbles: true }))
  })
}
