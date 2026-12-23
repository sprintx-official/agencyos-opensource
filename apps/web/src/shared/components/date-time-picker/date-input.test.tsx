// @vitest-environment jsdom
import { act, useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { useForm } from 'react-hook-form'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DateInput } from './date-input'
import { DateCellPicker } from './date-cell-picker'
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
const roots: Root[] = []
function render(element: React.ReactNode) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)
  act(() => root.render(element))
  return container
}
function clickDay(date: string) {
  const button = document.querySelector<HTMLButtonElement>(`button[aria-label="${date}"]`)
  expect(button).toBeTruthy()
  act(() => button!.click())
}
beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 9, 8, 12))
})
afterEach(() => {
  roots.splice(0).forEach((root) => act(() => root.unmount()))
  document.body.replaceChildren()
  vi.useRealTimers()
})

describe('global date picker integration', () => {
  it('updates controlled state before an inline blur save', () => {
    const saved = vi.fn()
    function Inline() {
      const [date, setDate] = useState('2026-10-08')
      return (
        <DateInput
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          onBlur={() => saved(date)}
        />
      )
    }
    const container = render(<Inline />)
    act(() => container.querySelector('input')!.click())
    expect(saved).not.toHaveBeenCalled()
    clickDay('October 12, 2026')
    expect(saved).toHaveBeenLastCalledWith('2026-10-12')
    expect(container.querySelector('input')!.value).toBe('2026-10-12')
    expect(document.querySelector('[role="dialog"]')).toBeNull()
  })

  it('keeps a nested editor open while interacting with the portal and saves once', () => {
    const saved = vi.fn()
    const outside = vi.fn()
    function Nested() {
      const [date, setDate] = useState('2026-10-08')
      return (
        <div onBlur={() => saved(date)}>
          <DateInput type="date" value={date} onChange={(event) => setDate(event.target.value)} />
        </div>
      )
    }
    const container = render(<Nested />)
    document.addEventListener('pointerdown', outside)
    try {
      act(() => container.querySelector('input')!.click())
      expect(saved).not.toHaveBeenCalled()
      const day = document.querySelector<HTMLButtonElement>('[aria-label="October 12, 2026"]')!
      act(() => day.dispatchEvent(new Event('pointerdown', { bubbles: true })))
      expect(outside).not.toHaveBeenCalled()
      act(() => day.click())
      expect(saved).toHaveBeenCalledExactlyOnceWith('2026-10-12')
    } finally {
      document.removeEventListener('pointerdown', outside)
    }
  })

  it('updates uncontrolled React Hook Form values through the registered input', () => {
    function Form() {
      const { register, watch } = useForm({ defaultValues: { date: '' } })
      return (
        <>
          <DateInput type="date" {...register('date')} />
          <output>{watch('date')}</output>
        </>
      )
    }
    const container = render(<Form />)
    act(() => container.querySelector('input')!.click())
    clickDay('October 12, 2026')
    expect(container.querySelector('output')!.textContent).toBe('2026-10-12')
  })

  it('preserves local datetime values and selected time', () => {
    const changed = vi.fn()
    const container = render(
      <DateInput
        type="datetime-local"
        defaultValue="2026-10-08T16:30"
        onChange={(e) => changed(e.target.value)}
      />,
    )
    act(() => container.querySelector('input')!.click())
    clickDay('October 12, 2026')
    expect(changed).toHaveBeenLastCalledWith('2026-10-12T16:30')
  })

  it('offers Later for datetime inputs and commits a local time three hours ahead', () => {
    const changed = vi.fn()
    const container = render(
      <DateInput type="datetime-local" onChange={(event) => changed(event.target.value)} />,
    )
    act(() => container.querySelector('input')!.click())
    const later = [...document.querySelectorAll('button')].find((button) =>
      button.textContent?.startsWith('Later'),
    )!
    act(() => later.click())
    expect(changed).toHaveBeenLastCalledWith('2026-10-08T15:00')
    expect(document.querySelector('[role="dialog"]')).toBeNull()
  })

  it('keeps out-of-range datetime shortcuts open with a validation message', () => {
    const changed = vi.fn()
    const container = render(
      <DateInput
        type="datetime-local"
        min="2026-10-08T16:00"
        onChange={(event) => changed(event.target.value)}
      />,
    )
    act(() => container.querySelector('input')!.click())
    const later = [...document.querySelectorAll('button')].find((button) =>
      button.textContent?.startsWith('Later'),
    )!
    act(() => later.click())
    expect(changed).not.toHaveBeenCalled()
    expect(document.querySelector('[role="alert"]')!.textContent).toContain('allowed range')
    expect(document.querySelector('[role="dialog"]')).not.toBeNull()
  })

  it('applies min/max to both calendar days and shortcuts', () => {
    const container = render(<DateInput type="date" min="2026-10-10" max="2026-10-15" />)
    act(() => container.querySelector('input')!.click())
    expect(
      document.querySelector<HTMLButtonElement>('[aria-label="October 8, 2026"]')!.disabled,
    ).toBe(true)
    expect(
      [...document.querySelectorAll('button')].find((b) => b.textContent === 'TodayThu')!.disabled,
    ).toBe(true)
    expect(
      document.querySelector<HTMLButtonElement>('[aria-label="October 16, 2026"]')!.disabled,
    ).toBe(true)
  })

  it('dismisses on Escape and restores focus without changing a value', () => {
    const changed = vi.fn()
    const container = render(<DateInput type="date" defaultValue="2026-10-08" onChange={changed} />)
    const input = container.querySelector('input')!
    act(() => input.click())
    act(() =>
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })),
    )
    expect(document.querySelector('[role="dialog"]')).toBeNull()
    expect(document.activeElement).toBe(input)
    expect(changed).not.toHaveBeenCalled()
  })

  it('saves table dates at UTC midnight and retains the panel after failure', async () => {
    const save = vi
      .fn()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce(undefined)
    const container = render(<DateCellPicker value={null} onSave={save} />)
    act(() => container.querySelector('button')!.click())
    await act(async () => clickDay('October 12, 2026'))
    expect(save).toHaveBeenCalledWith('2026-10-12T00:00:00.000Z')
    expect(document.querySelector('[role="alert"]')!.textContent).toContain('Could not save')
    await act(async () => clickDay('October 12, 2026'))
    expect(document.querySelector('[role="dialog"]')).toBeNull()
  })
})
