// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it } from 'vitest'
import type { DashboardStats } from '../types'
import { UnfinishedDeliverablesPanel } from './unfinished-deliverables-panel'

const roots: Root[] = []

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
})

function makeItems(): DashboardStats['unfinishedDeliverables'] {
  return Array.from({ length: 7 }, (_, index) => ({
    id: `deliverable-${index + 1}`,
    name: `Deliverable ${index + 1}`,
    status: index % 2 === 0 ? ('PENDING' as const) : ('IN_PROGRESS' as const),
    internalDeadline:
      index === 6 ? null : new Date(Date.now() + (index + 1) * 86_400_000).toISOString(),
    project: { id: `project-${index + 1}`, name: `Project ${index + 1}` },
    assignedTo: {
      id: `user-${index + 1}`,
      firstName: 'Builder',
      lastName: String(index + 1),
      avatarUrl: null,
    },
  }))
}

function renderPanel() {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)
  act(() => {
    root.render(
      <MemoryRouter>
        <UnfinishedDeliverablesPanel items={makeItems()} />
      </MemoryRouter>,
    )
  })
  return container
}

function clickControl(container: HTMLElement, label: string) {
  const button = [...container.querySelectorAll('button')].find(
    (candidate) => candidate.textContent?.trim() === label,
  )
  if (!button) throw new Error(`Missing ${label} button`)
  act(() => button.click())
}

describe('UnfinishedDeliverablesPanel', () => {
  it('shows six rows until View all expands the scrollable complete list', () => {
    const container = renderPanel()

    expect(container.textContent).toContain('Deliverable 6')
    expect(container.textContent).not.toContain('Deliverable 7')
    expect(container.textContent).not.toContain('No deadline')

    clickControl(container, 'View all')

    expect(container.textContent).toContain('Deliverable 7')
    expect(container.textContent).toContain('No deadline')
    const scrollArea = container.querySelector('[data-testid="unfinished-deliverables-scroll"]')
    expect(scrollArea?.className).toContain('overflow-y-auto')
    expect(
      container.querySelector('a[href="/projects/project-7/deliverables/deliverable-7"]'),
    ).not.toBeNull()
  })

  it('collapses the list again with Show less', () => {
    const container = renderPanel()

    clickControl(container, 'View all')
    clickControl(container, 'Show less')

    expect(container.textContent).not.toContain('Deliverable 7')
    expect(container.querySelector('[data-testid="unfinished-deliverables-scroll"]')).toBeNull()
  })
})
