// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { User } from '@agencyos/types'
import { useAuthStore } from '@/shared/lib/auth'
import { UserSelect } from './user-select'

const user = (id: string, firstName: string, lastName: string, email?: string) =>
  ({
    id,
    firstName,
    lastName,
    email,
    phone: null,
    designation: null,
    avatarUrl: null,
    status: 'ACTIVE',
    timezone: 'UTC',
    createdAt: '2026-01-01',
    role: 'BUILDER',
  }) as User

const users = [
  user('u3', 'Zara', 'Kerr', 'zara@example.com'),
  user('u1', 'Adam', 'Malik', 'adam@example.com'),
  user('u2', 'Henry', 'Brooks', 'henry@example.com'),
]

function render(ui: React.ReactElement) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  act(() => root.render(ui))
  return {
    container,
    unmount: () => {
      act(() => root.unmount())
      container.remove()
    },
  }
}

const panel = () => document.querySelector('[data-user-select-panel]') as HTMLElement | null
const rowNames = () =>
  [...(panel()?.querySelectorAll('button') ?? [])]
    .map((b) => b.textContent?.trim() ?? '')
    .filter((t) => t && !t.startsWith('Unassign'))

const openPanel = (container: HTMLElement) => {
  const trigger = container.querySelector('button') as HTMLElement
  act(() => trigger.click())
}

const typeSearch = (value: string) => {
  const input = panel()?.querySelector('input') as HTMLInputElement
  act(() => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
    setter?.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

afterEach(() => useAuthStore.setState({ user: null }))

describe('UserSelect', () => {
  it('shows the placeholder when nothing is assigned', () => {
    const { container, unmount } = render(
      <UserSelect value={null} getUsers={() => users} onChange={() => undefined} />,
    )
    expect(container.textContent).toContain('— unassigned')
    unmount()
  })

  it('renders no panel until opened', () => {
    const { unmount } = render(
      <UserSelect value={null} getUsers={() => users} onChange={() => undefined} />,
    )
    expect(panel()).toBeNull()
    unmount()
  })

  it('opens a searchable panel listing people alphabetically', () => {
    const { container, unmount } = render(
      <UserSelect value={null} getUsers={() => users} onChange={() => undefined} />,
    )
    openPanel(container)
    expect(panel()).not.toBeNull()
    expect(panel()?.querySelector('input')).not.toBeNull()
    const names = rowNames()
    expect(names[0]).toContain('Adam Malik')
    expect(names[1]).toContain('Henry Brooks')
    expect(names[2]).toContain('Zara Kerr')
    unmount()
  })

  it('filters by name', () => {
    const { container, unmount } = render(
      <UserSelect value={null} getUsers={() => users} onChange={() => undefined} />,
    )
    openPanel(container)
    typeSearch('zara')
    const names = rowNames()
    expect(names).toHaveLength(1)
    expect(names[0]).toContain('Zara Kerr')
    unmount()
  })

  it('filters by email', () => {
    const { container, unmount } = render(
      <UserSelect value={null} getUsers={() => users} onChange={() => undefined} />,
    )
    openPanel(container)
    typeSearch('henry@example')
    expect(rowNames()[0]).toContain('Henry Brooks')
    unmount()
  })

  it('reports when nothing matches', () => {
    const { container, unmount } = render(
      <UserSelect value={null} getUsers={() => users} onChange={() => undefined} />,
    )
    openPanel(container)
    typeSearch('nobody')
    expect(panel()?.textContent).toContain('No people found')
    unmount()
  })

  it('pins the signed-in user first and marks them', () => {
    useAuthStore.setState({ user: { id: 'u3', firstName: 'Zara' } as never })
    const { container, unmount } = render(
      <UserSelect value={null} getUsers={() => users} onChange={() => undefined} />,
    )
    openPanel(container)
    const first = rowNames()[0] ?? ''
    expect(first).toContain('Zara Kerr')
    expect(first).toContain('(Me)')
    unmount()
  })

  it('calls onChange with the picked user id', () => {
    const onChange = vi.fn()
    const { container, unmount } = render(
      <UserSelect value={null} getUsers={() => users} onChange={onChange} />,
    )
    openPanel(container)
    const row = [...(panel()?.querySelectorAll('button') ?? [])].find((b) =>
      b.textContent?.includes('Henry Brooks'),
    ) as HTMLElement
    act(() => row.click())
    expect(onChange).toHaveBeenCalledWith('u2')
    unmount()
  })

  it('unassigns when the assigned person is clicked', () => {
    const onChange = vi.fn()
    const { container, unmount } = render(
      <UserSelect
        value={{ id: 'u2', firstName: 'Henry', lastName: 'Brooks' }}
        getUsers={() => users}
        onChange={onChange}
      />,
    )
    openPanel(container)
    const assigned = panel()?.querySelector('button') as HTMLElement
    act(() => assigned.click())
    expect(onChange).toHaveBeenCalledWith(null)
    unmount()
  })

  it('lists the assigned user once, in Assigned and not again under People', () => {
    const { container, unmount } = render(
      <UserSelect
        value={{ id: 'u2', firstName: 'Henry', lastName: 'Brooks' }}
        getUsers={() => users}
        onChange={() => undefined}
      />,
    )
    openPanel(container)
    const matching = [...(panel()?.querySelectorAll('button') ?? [])].filter((b) =>
      b.textContent?.includes('Henry Brooks'),
    )
    expect(matching).toHaveLength(1)
    unmount()
  })

  it('drops duplicate ids from the people list', () => {
    const dupes = [...users, user('u1', 'Adam', 'Malik', 'adam@example.com')]
    const { container, unmount } = render(
      <UserSelect value={null} getUsers={() => dupes} onChange={() => undefined} />,
    )
    openPanel(container)
    const matching = [...(panel()?.querySelectorAll('button') ?? [])].filter((b) =>
      b.textContent?.includes('Adam Malik'),
    )
    expect(matching).toHaveLength(1)
    unmount()
  })

  it('closes on Escape', () => {
    const { container, unmount } = render(
      <UserSelect value={null} getUsers={() => users} onChange={() => undefined} />,
    )
    openPanel(container)
    act(() => {
      panel()?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    })
    expect(panel()).toBeNull()
    unmount()
  })

  it('highlights nothing until the user navigates or searches', () => {
    const { container, unmount } = render(
      <UserSelect value={null} getUsers={() => users} onChange={() => undefined} />,
    )
    openPanel(container)
    expect(panel()?.querySelectorAll('.bg-warm')).toHaveLength(0)
    unmount()
  })

  it('does nothing on Enter while no row is highlighted', () => {
    const onChange = vi.fn()
    const { container, unmount } = render(
      <UserSelect value={null} getUsers={() => users} onChange={onChange} />,
    )
    openPanel(container)
    act(() => {
      panel()?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    })
    expect(onChange).not.toHaveBeenCalled()
    unmount()
  })

  it('highlights the top match once a search is typed', () => {
    const { container, unmount } = render(
      <UserSelect value={null} getUsers={() => users} onChange={() => undefined} />,
    )
    openPanel(container)
    typeSearch('a')
    expect(panel()?.querySelectorAll('.bg-warm').length).toBeGreaterThan(0)
    unmount()
  })

  it('picks the first row on Enter after one ArrowDown', () => {
    const onChange = vi.fn()
    const { container, unmount } = render(
      <UserSelect value={null} getUsers={() => users} onChange={onChange} />,
    )
    openPanel(container)
    const el = panel() as HTMLElement
    act(() => {
      el.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
    })
    act(() => {
      el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    })
    expect(onChange).toHaveBeenCalledWith('u1')
    unmount()
  })
})
