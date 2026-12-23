// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { EditableDateCell, EditableTextCell } from './cells'
import { InlineTextCell } from '@/shared/components/list-kit/inline-text-cell'
import { DataTable } from '@/shared/components/list-kit/data-table'

const cleanups: (() => void)[] = []
afterEach(() => cleanups.splice(0).forEach((cleanup) => cleanup()))

function mount(node: React.ReactNode) {
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  act(() => root.render(node))
  cleanups.push(() => {
    act(() => root.unmount())
    host.remove()
  })
  return host
}

function button(label: string) {
  return [...document.querySelectorAll('button')].find(
    (el) => el.getAttribute('aria-label') === label || el.textContent?.trim() === label,
  )!
}

async function press(target: Element, key: string) {
  await act(async () => {
    target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
  })
}

function type(input: HTMLInputElement, value: string) {
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

describe('table date editing', () => {
  it('opens a calendar on the first click without changing the value', () => {
    const save = vi.fn()
    const host = mount(<EditableDateCell value="2026-08-18T00:00:00.000Z" onSave={save} />)
    act(() => host.querySelector('button')!.click())
    expect(document.querySelector('[role="dialog"][aria-label="Choose date"]')).not.toBeNull()
    expect(button('August 18, 2026').getAttribute('aria-pressed')).toBe('true')
    expect(save).not.toHaveBeenCalled()
  })

  it('saves a calendar day once as UTC midnight and closes', async () => {
    const save = vi.fn()
    const host = mount(<EditableDateCell value="2026-08-18T00:00:00.000Z" onSave={save} />)
    act(() => host.querySelector('button')!.click())
    await act(async () => button('August 25, 2026').click())
    expect(save).toHaveBeenCalledExactlyOnceWith('2026-08-25T00:00:00.000Z')
    expect(document.querySelector('[role="dialog"]')).toBeNull()
  })

  it('cancels a typed date with Escape without saving', async () => {
    const save = vi.fn()
    const host = mount(<EditableDateCell value={null} onSave={save} />)
    act(() => host.querySelector('button')!.click())
    const input = document.querySelector('input[aria-label="Date"]') as HTMLInputElement
    expect(input).not.toBeNull()
    type(input, '2026-12-25')
    await press(input, 'Escape')
    expect(save).not.toHaveBeenCalled()
    expect(document.querySelector('[role="dialog"]')).toBeNull()
  })
  it('rejects invalid dates and leaves the calendar open for correction', async () => {
    const save = vi.fn()
    const host = mount(<EditableDateCell value={null} onSave={save} />)
    act(() => host.querySelector('button')!.click())
    const input = document.querySelector('input[aria-label="Date"]') as HTMLInputElement
    type(input, '2026-02-31')
    await press(input, 'Enter')
    expect(save).not.toHaveBeenCalled()
    expect(document.querySelector('[role="alert"]')?.textContent).toContain('valid date')
    type(input, '2026-12-25')
    await press(input, 'Enter')
    expect(save).toHaveBeenCalledExactlyOnceWith('2026-12-25T00:00:00.000Z')
  })

  it('clears an existing date with one save', async () => {
    const save = vi.fn()
    const host = mount(<EditableDateCell value="2026-08-18T00:00:00.000Z" onSave={save} />)
    act(() => host.querySelector('button')!.click())
    await act(async () => button('Clear date').click())
    expect(save).toHaveBeenCalledExactlyOnceWith(null)
  })

  it('returns Escape focus to the grid cell rather than adding a button outline', async () => {
    const host = mount(
      <DataTable
        data={[{ id: 'a', date: '2026-08-18T00:00:00.000Z' }]}
        getRowId={(row) => row.id}
        keyboardNavigation
        columns={[
          {
            id: 'date',
            header: 'Date',
            cell: ({ row }) => <EditableDateCell value={row.original.date} onSave={vi.fn()} />,
          },
        ]}
      />,
    )
    act(() =>
      host
        .querySelector('[data-cell-id="a:date"] button')!
        .dispatchEvent(new MouseEvent('click', { bubbles: true })),
    )
    await press(document.querySelector('input[aria-label="Date"]')!, 'Escape')
    expect(document.activeElement).toBe(host.querySelector('[data-cell-id="a:date"]'))
    expect(document.querySelector('[role="dialog"]')).toBeNull()
  })

  it('keeps read-only dates inert', () => {
    const save = vi.fn()
    const host = mount(<EditableDateCell value="2026-08-18T00:00:00.000Z" onSave={save} readOnly />)
    expect(host.querySelector('button')).toBeNull()
    expect(host.textContent).toBe('Aug 18, 2026')
  })

  it('allows a single click on another date trigger to switch calendars', () => {
    const host = mount(
      <>
        <EditableDateCell value="2026-08-18T00:00:00.000Z" onSave={vi.fn()} />
        <EditableDateCell value="2026-12-25T00:00:00.000Z" onSave={vi.fn()} />
      </>,
    )
    act(() => host.querySelectorAll('button')[0].click())
    act(() => {
      host.querySelectorAll('button')[1].dispatchEvent(new Event('pointerdown', { bubbles: true }))
      host.querySelectorAll('button')[1].click()
    })
    expect(document.querySelectorAll('[role="dialog"]')).toHaveLength(1)
    expect(button('December 25, 2026').getAttribute('aria-pressed')).toBe('true')
  })
})

describe('inline text editing', () => {
  it('focuses immediately with the caret at the end', () => {
    const host = mount(<EditableTextCell value="Existing title" onSave={vi.fn()} />)
    act(() => host.querySelector('button')!.click())
    const input = host.querySelector('input')!
    expect(document.activeElement).toBe(input)
    expect(input.selectionStart).toBe(14)
    expect(input.selectionEnd).toBe(14)
  })

  it('submits once when Enter is followed by blur while saving', async () => {
    let resolve!: () => void
    const save = vi.fn(
      () =>
        new Promise<void>((done) => {
          resolve = done
        }),
    )
    const host = mount(<EditableTextCell value="Existing title" onSave={save} />)
    act(() => host.querySelector('button')!.click())
    const input = host.querySelector('input')!
    type(input, 'New title')
    await press(input, 'Enter')
    act(() => input.dispatchEvent(new FocusEvent('focusout', { bubbles: true })))
    expect(save).toHaveBeenCalledExactlyOnceWith('New title')
    await act(async () => resolve())
  })

  it('keeps an unsaved draft available when saving fails', async () => {
    const host = mount(
      <EditableTextCell
        value="Existing title"
        onSave={vi.fn().mockRejectedValue(new Error('offline'))}
      />,
    )
    act(() => host.querySelector('button')!.click())
    type(host.querySelector('input')!, 'New title')
    await press(host.querySelector('input')!, 'Enter')
    expect(host.querySelector('input')?.value).toBe('New title')
    expect(host.querySelector('input')?.getAttribute('aria-invalid')).toBe('true')
  })
  it('cancels a changed draft without submitting it', async () => {
    const save = vi.fn()
    const host = mount(<EditableTextCell value="Existing title" onSave={save} />)
    act(() => host.querySelector('button')!.click())
    type(host.querySelector('input')!, 'Discard me')
    await press(host.querySelector('input')!, 'Escape')
    expect(save).not.toHaveBeenCalled()
    expect(host.textContent).toBe('Existing title')
  })

  it('commits with Tab and moves to the next grid cell', async () => {
    const save = vi.fn()
    const host = mount(
      <DataTable
        data={[{ id: 'a', name: 'Alpha' }]}
        getRowId={(row) => row.id}
        keyboardNavigation
        columns={[
          {
            id: 'name',
            header: 'Name',
            cell: ({ row }) => <EditableTextCell value={row.original.name} onSave={save} />,
          },
          { id: 'status', header: 'Status', cell: () => 'Ready' },
        ]}
      />,
    )
    act(() =>
      host
        .querySelector('[data-cell-id="a:name"] button')!
        .dispatchEvent(new MouseEvent('click', { bubbles: true })),
    )
    type(host.querySelector('input')!, 'Beta')
    await press(host.querySelector('input')!, 'Tab')
    expect(save).toHaveBeenCalledExactlyOnceWith('Beta')
    expect(document.activeElement).toBe(host.querySelector('[data-cell-id="a:status"]'))
  })
  it('allows fractional values for existing numeric editor consumers', async () => {
    const save = vi.fn()
    const host = mount(<InlineTextCell value="100" onSave={save} type="number" />)
    act(() => host.querySelector('button')!.click())
    type(host.querySelector('input')!, '123.45')
    await press(host.querySelector('input')!, 'Enter')
    expect(save).toHaveBeenCalledExactlyOnceWith('123.45')
  })
})
