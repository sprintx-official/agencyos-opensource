// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AnalyticsDateCell } from './analytics-date-cell'

const roots: Root[] = []
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
})

describe('AnalyticsDateCell', () => {
  it('saves an edited date with Enter', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined)
    const container = renderCell(onSave)

    click(container.querySelector('button'))
    const input = container.querySelector<HTMLInputElement>('input[type="date"]')
    changeInput(input, '2026-08-18')
    await pressKey(input, 'Enter')

    expect(onSave).toHaveBeenCalledWith('2026-08-18')
  })

  it('restores the saved date with Escape', () => {
    const onSave = vi.fn().mockResolvedValue(undefined)
    const container = renderCell(onSave)

    click(container.querySelector('button'))
    const input = container.querySelector<HTMLInputElement>('input[type="date"]')
    changeInput(input, '2026-08-18')
    pressKeySync(input, 'Escape')

    expect(onSave).not.toHaveBeenCalled()
    expect(container.querySelector('button')?.textContent).toBe('Aug 19, 2026')
  })
})

function renderCell(onSave: (value: string) => Promise<void>) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)
  act(() => root.render(<AnalyticsDateCell value="2026-08-19T00:00:00.000Z" onSave={onSave} />))
  return container
}

function click(button: HTMLButtonElement | null) {
  if (!button) throw new Error('Date button not found')
  act(() => button.click())
}

function changeInput(input: HTMLInputElement | null, value: string) {
  if (!input) throw new Error('Date input not found')
  act(() => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
    setter?.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
    input.dispatchEvent(new Event('change', { bubbles: true }))
  })
}

async function pressKey(input: HTMLInputElement | null, key: string) {
  if (!input) throw new Error('Date input not found')
  await act(async () => {
    input.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
    await Promise.resolve()
  })
}

function pressKeySync(input: HTMLInputElement | null, key: string) {
  if (!input) throw new Error('Date input not found')
  act(() => input.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true })))
}
