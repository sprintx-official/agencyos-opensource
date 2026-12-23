// @vitest-environment jsdom
import { act, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it } from 'vitest'
import type { ColumnDef } from '@tanstack/react-table'
import { DataTable } from './data-table'
import { UserSelect } from '../user-select'

type Item = { id: string; name: string; status: string }
const rows = [
  { id: 'a', name: 'Alpha', status: 'Ready' },
  { id: 'b', name: 'Beta', status: 'Done' },
]

function Editor({ value }: { value: string }) {
  const [open, setOpen] = useState(false)
  return open ? (
    <input
      aria-label="Edit status"
      defaultValue={value}
      autoFocus
      onKeyDown={(e) => {
        if (e.key === 'Escape') setOpen(false)
      }}
    />
  ) : (
    <button
      onClick={(e) => {
        e.stopPropagation()
        setOpen(true)
      }}
    >
      {value}
    </button>
  )
}

const columns: ColumnDef<Item, unknown>[] = [
  { id: 'name', header: 'Name', accessorKey: 'name', meta: { label: 'Name', pinned: true } },
  {
    id: 'status',
    header: 'Status',
    meta: { label: 'Status' },
    cell: ({ row }) => <Editor value={row.original.status} />,
  },
]
const cleanups: (() => void)[] = []
afterEach(() => cleanups.splice(0).forEach((cleanup) => cleanup()))

function mount(defs = columns) {
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  act(() =>
    root.render(<DataTable data={rows} columns={defs} getRowId={(r) => r.id} keyboardNavigation />),
  )
  cleanups.push(() => {
    act(() => root.unmount())
    host.remove()
  })
  return host
}

async function press(target: Element, key: string) {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
  await act(async () => {
    target.dispatchEvent(event)
  })
  return event
}

const cell = (host: Element, id: string) =>
  host.querySelector(`[data-cell-id="${id}"]`) as HTMLElement
const button = (host: Element, label: string) =>
  [...host.querySelectorAll('button')].find(
    (el) => el.getAttribute('aria-label') === label || el.textContent?.trim() === label,
  ) as HTMLButtonElement

describe('DataTable embedded editor navigation', () => {
  it('starts navigation from a focused cell without a mouse click', async () => {
    const host = mount()
    act(() => cell(host, 'a:status').focus())
    await press(cell(host, 'a:status'), 'ArrowDown')
    expect(document.activeElement).toBe(cell(host, 'b:status'))
  })

  it('preserves native Enter activation for focused child links and row actions', async () => {
    const host = mount([
      {
        id: 'name',
        header: 'Name',
        cell: () => (
          <>
            <button>Peek</button>
            <a href="/accounts/example">Account</a>
          </>
        ),
      },
      columns[1]!,
    ])
    act(() => cell(host, 'a:name').click())
    const link = cell(host, 'a:name').querySelector('a')!
    act(() => link.focus())
    expect((await press(link, 'Enter')).defaultPrevented).toBe(false)
    expect(
      (await press(cell(host, 'a:name').querySelector('button')!, 'Enter')).defaultPrevented,
    ).toBe(false)
  })
  it('returns focus from a portal picker without stealing its arrow keys', async () => {
    const host = mount([
      columns[0]!,
      {
        id: 'status',
        header: 'Owner',
        cell: () => <UserSelect value={null} getUsers={() => []} onChange={() => {}} />,
      },
    ])
    act(() => cell(host, 'a:status').querySelector('button')!.click())
    const search = document.body.querySelector('input')!
    expect(document.activeElement).toBe(search)
    await press(search, 'ArrowDown')
    expect(cell(host, 'a:status').hasAttribute('data-active-cell')).toBe(true)
    await press(search, 'Escape')
    expect(document.activeElement).toBe(cell(host, 'a:status'))
  })
  it('tracks a directly clicked editor even when its trigger stops bubbling', async () => {
    const host = mount()
    act(() => button(host, 'Ready').click())
    expect(cell(host, 'a:status').hasAttribute('data-active-cell')).toBe(true)
    await press(host.querySelector('input')!, 'Escape')
    await press(cell(host, 'a:status'), 'ArrowDown')
    expect(document.activeElement).toBe(cell(host, 'b:status'))
  })
  it('moves focus to the adjacent cell and opens its existing editor with Enter', async () => {
    const host = mount()
    act(() => cell(host, 'a:name').click())
    await press(cell(host, 'a:name'), 'ArrowRight')
    expect(document.activeElement).toBe(cell(host, 'a:status'))
    await press(cell(host, 'a:status'), 'Enter')
    expect(host.querySelector('input[aria-label="Edit status"]')).not.toBeNull()
    await press(host.querySelector('input')!, 'ArrowDown')
    expect(cell(host, 'a:status').hasAttribute('data-active-cell')).toBe(true)
    await press(host.querySelector('input')!, 'Escape')
    expect(host.querySelector('input[aria-label="Edit status"]')).toBeNull()
    expect(document.activeElement).toBe(cell(host, 'a:status'))
  })

  it('lets Tab leave the last cell rather than trapping focus', async () => {
    const host = mount()
    act(() => cell(host, 'b:status').click())
    expect((await press(cell(host, 'b:status'), 'Tab')).defaultPrevented).toBe(false)
  })
})

describe('DataTable column controls', () => {
  it('pins a column with zero offset even without row numbers', () => {
    const host = mount()
    expect(cell(host, 'a:name').style.position).toBe('sticky')
    expect(cell(host, 'a:name').style.left).toBe('0px')
  })

  it('offers a named column menu and hides a field through it', () => {
    const host = mount()
    expect(button(host, 'Status column options')).toBeDefined()
    act(() => button(host, 'Status column options').click())
    act(() => button(document.body, 'Hide "Status"').click())
    expect(host.querySelector('[data-cell-id="a:status"]')).toBeNull()
  })

  it('focuses the menu and restores its trigger with Escape', async () => {
    const host = mount()
    act(() => cell(host, 'a:name').click())
    const trigger = button(host, 'Status column options')
    act(() => trigger.click())
    expect(document.activeElement).toBe(button(document.body, 'Fit to content'))
    await press(document.activeElement!, 'Escape')
    expect(host.querySelector('[role="dialog"]')).toBeNull()
    expect(document.activeElement).toBe(trigger)
  })

  it('filters configurable fields by their label', () => {
    const host = mount()
    act(() => button(host, 'Status column options').click())
    act(() => button(document.body, 'Configure columns…').click())
    const input = document.querySelector('input[placeholder="Search fields…"]') as HTMLInputElement
    expect(input).not.toBeNull()
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(
        input,
        'status',
      )
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
    const labels = [...document.querySelectorAll('label')].map((el) => el.textContent?.trim())
    expect(labels).toEqual(['Status'])
  })
})
