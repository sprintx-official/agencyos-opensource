// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { selectHrDeskNav, selectWorkstationNav } from './sidebar-nav'
import { SidebarWorkstation } from './sidebar-workstation'

const roots: Root[] = []
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
})

describe('selectWorkstationNav', () => {
  it('groups workspace pages for owners and BD', () => {
    const expected = ['Tasks', 'Projects', 'Documents', 'Files', 'Blockers']

    expect(selectWorkstationNav('OWNER').map((item) => item.label)).toEqual(expected)
    expect(selectWorkstationNav('BD').map((item) => item.label)).toEqual(expected)
  })

  it('omits Projects for HR', () => {
    expect(selectWorkstationNav('HR').map((item) => item.label)).toEqual([
      'Tasks',
      'Documents',
      'Files',
      'Blockers',
    ])
  })

  it('leaves builders on the flat nav', () => {
    expect(selectWorkstationNav('BUILDER')).toEqual([])
    expect(selectWorkstationNav(undefined)).toEqual([])
  })
})

describe('selectHrDeskNav', () => {
  it('groups HR pages for owners only', () => {
    expect(selectHrDeskNav('OWNER').map((item) => item.label)).toEqual([
      'Employees',
      'Attendance',
      'Leave',
      'Assets',
      'Hiring',
    ])
    expect(selectHrDeskNav('HR')).toEqual([])
    expect(selectHrDeskNav('BD')).toEqual([])
  })
})

describe('SidebarWorkstation', () => {
  it('reveals the sub navigation on hover and hides it after leaving', () => {
    vi.useFakeTimers()
    try {
      const container = renderWorkstation()
      const row = container.querySelector('[data-testid="sidebar-workstation"]') as HTMLElement

      expect(flyout()).toBeNull()

      act(() => {
        row.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }))
      })
      const links = Array.from(flyout()?.querySelectorAll('a') ?? [])
      expect(links.map((link) => link.textContent)).toEqual(['Tasks', 'Projects'])
      expect(links.map((link) => link.getAttribute('href'))).toEqual(['/tasks', '/projects'])

      act(() => {
        row.dispatchEvent(new MouseEvent('mouseout', { bubbles: true }))
        vi.runAllTimers()
      })
      expect(flyout()).toBeNull()
    } finally {
      vi.useRealTimers()
    }
  })

  it('never navigates from the row itself', () => {
    const container = renderWorkstation()
    const row = container.querySelector('[data-testid="sidebar-workstation"]') as HTMLElement

    expect(row.tagName).toBe('BUTTON')
    expect(row.getAttribute('href')).toBeNull()
    expect(row.getAttribute('aria-expanded')).toBe('false')
  })

  it('supports a named flyout row', () => {
    const container = renderWorkstation({ label: 'HR Desk', testId: 'sidebar-hr-desk' })
    const row = container.querySelector('[data-testid="sidebar-hr-desk"]')

    expect(row?.textContent).toContain('HR Desk')
  })

  it('marks the row active while a sub page is open', () => {
    const container = renderWorkstation({ activePath: '/projects' })
    const row = container.querySelector('[data-testid="sidebar-workstation"]') as HTMLElement

    expect(row.className).toContain('bg-warm')
  })
})

function renderWorkstation({
  activePath = '/',
  label,
  testId,
}: { activePath?: string; label?: string; testId?: string } = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)

  act(() => {
    root.render(
      <MemoryRouter initialEntries={[activePath]}>
        <SidebarWorkstation
          items={[
            { label: 'Tasks', path: '/tasks', icon: null },
            { label: 'Projects', path: '/projects', icon: null },
          ]}
          collapsed={false}
          rowClass={(isActive) => (isActive ? 'bg-warm text-ink' : 'text-muted')}
          isPathActive={(path) => activePath === path}
          showUnreadDot={false}
          label={label}
          testId={testId}
        />
      </MemoryRouter>,
    )
  })

  return container
}

function flyout() {
  return document.querySelector('[data-testid="workstation-flyout"]')
}
