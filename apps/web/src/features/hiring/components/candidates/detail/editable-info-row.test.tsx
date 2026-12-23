// @vitest-environment jsdom

import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { describe, expect, it, vi } from 'vitest'
import { EditableInfoRow } from './editable-info-row'

function renderRow(props: React.ComponentProps<typeof EditableInfoRow>) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  act(() => root.render(<EditableInfoRow {...props} />))
  return {
    container,
    rerender: (nextProps: React.ComponentProps<typeof EditableInfoRow>) => {
      act(() => root.render(<EditableInfoRow {...nextProps} />))
    },
    unmount: () => {
      act(() => root.unmount())
      container.remove()
    },
  }
}

function startEditing(container: HTMLElement, label: string) {
  const trigger = container.querySelector(`[aria-label="Edit ${label}"]`) as HTMLButtonElement
  act(() => trigger.click())
  return container.querySelector(`[aria-label="${label}"]`) as HTMLInputElement
}

function enterValue(input: HTMLInputElement, value: string) {
  act(() => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
    setter?.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

async function pressKey(input: HTMLInputElement, key: string) {
  await act(async () => {
    input.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
    await Promise.resolve()
  })
}

async function blur(input: HTMLInputElement) {
  await act(async () => {
    input.dispatchEvent(new FocusEvent('focusout', { bubbles: true }))
    await Promise.resolve()
  })
}

describe('EditableInfoRow', () => {
  it('keeps the same grid and value cell while editing', () => {
    const view = renderRow({ label: 'City', value: 'Lahore', onSave: vi.fn() })
    const row = view.container.querySelector('[data-slot="field-row"]')
    const valueCell = view.container.querySelector('[data-slot="field-value"]')

    startEditing(view.container, 'City')

    expect(view.container.querySelector('[data-slot="field-row"]')).toBe(row)
    expect(view.container.querySelector('[data-slot="field-value"]')).toBe(valueCell)
    expect(row?.className).toContain('grid-cols-[minmax(5.5rem,0.85fr)_minmax(0,1.15fr)]')
    expect(valueCell?.querySelector('[aria-label="City"]')).not.toBeNull()
    view.unmount()
  })

  it('does not add a visible saving row', async () => {
    let resolveSave: (() => void) | undefined
    const onSave = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveSave = resolve
        }),
    )
    const view = renderRow({ label: 'City', value: 'Lahore', onSave })
    const input = startEditing(view.container, 'City')
    enterValue(input, 'Karachi')

    act(() => {
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    })

    expect(input.disabled).toBe(true)
    expect(input.className).toContain('disabled:opacity-60')
    expect(view.container.querySelector('[role="status"]')?.className).toContain('sr-only')
    await act(async () => resolveSave?.())
    view.unmount()
  })

  it('saves a changed text value on Enter', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined)
    const view = renderRow({ label: 'City', value: 'Lahore', onSave })
    const input = startEditing(view.container, 'City')

    enterValue(input, 'Karachi')
    await pressKey(input, 'Enter')

    expect(onSave).toHaveBeenCalledWith('Karachi')
    expect(view.container.textContent).toContain('Karachi')
    view.unmount()
  })

  it('cancels an edit on Escape without saving', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined)
    const view = renderRow({ label: 'City', value: 'Lahore', onSave })
    const input = startEditing(view.container, 'City')

    enterValue(input, 'Karachi')
    await pressKey(input, 'Escape')

    expect(onSave).not.toHaveBeenCalled()
    expect(view.container.textContent).toContain('Lahore')
    view.unmount()
  })

  it('saves an empty optional value as null on blur', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined)
    const view = renderRow({ label: 'Phone', value: '123', onSave })
    const input = startEditing(view.container, 'Phone')

    enterValue(input, '   ')
    await blur(input)

    expect(onSave).toHaveBeenCalledWith(null)
    view.unmount()
  })

  it('keeps the editor open and shows validation errors', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined)
    const view = renderRow({
      label: 'Email',
      value: 'person@example.com',
      type: 'email',
      validate: () => 'Enter a valid email',
      onSave,
    })
    const input = startEditing(view.container, 'Email')

    enterValue(input, 'invalid')
    await pressKey(input, 'Enter')

    expect(onSave).not.toHaveBeenCalled()
    expect(view.container.querySelector('[role="alert"]')?.textContent).toBe('Enter a valid email')
    expect(view.container.querySelector('[aria-label="Email"]')).not.toBeNull()
    view.unmount()
  })

  it('does not submit twice when Enter is followed by blur', async () => {
    let resolveSave: (() => void) | undefined
    const onSave = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveSave = resolve
        }),
    )
    const view = renderRow({ label: 'City', value: 'Lahore', onSave })
    const input = startEditing(view.container, 'City')
    enterValue(input, 'Karachi')

    act(() => {
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
      input.dispatchEvent(new FocusEvent('focusout', { bubbles: true }))
    })

    expect(onSave).toHaveBeenCalledTimes(1)
    await act(async () => resolveSave?.())
    view.unmount()
  })

  it('keeps the attempted value available after a rejected save', async () => {
    const onSave = vi.fn().mockRejectedValue(new Error('Save failed'))
    const view = renderRow({ label: 'City', value: 'Lahore', onSave })
    const input = startEditing(view.container, 'City')

    enterValue(input, 'Karachi')
    await pressKey(input, 'Enter')

    expect((view.container.querySelector('[aria-label="City"]') as HTMLInputElement).value).toBe(
      'Karachi',
    )
    view.unmount()
  })

  it('hides an active editor when the row becomes read-only during a save', async () => {
    let resolveSave: (() => void) | undefined
    const onSave = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveSave = resolve
        }),
    )
    const editableProps = {
      label: 'Current salary',
      value: 125000,
      renderValue: () => '••••••',
      type: 'number' as const,
      onSave,
    }
    const view = renderRow(editableProps)
    const input = startEditing(view.container, 'Current salary')
    enterValue(input, '150000')
    act(() => {
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    })

    view.rerender({ ...editableProps, editable: false })

    expect(view.container.querySelector('[aria-label="Current salary"]')).toBeNull()
    expect(view.container.textContent).toContain('••••••')

    await act(async () => resolveSave?.())
    view.unmount()
  })
})
