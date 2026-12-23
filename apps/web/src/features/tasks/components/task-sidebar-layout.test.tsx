// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { TaskInfo } from '@agencyos/types'
import { TaskSidebar } from './task-sidebar'
import {
  restorePopoverApi,
  stubPopoverApi,
} from '@/shared/components/share-dialog/share-dialog-test-utils'

const roots: Root[] = []
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

beforeEach(stubPopoverApi)

afterEach(() => {
  restorePopoverApi()
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
})

describe('TaskSidebar detail presentation', () => {
  it('becomes a two-column inline property grid on desktop', () => {
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    roots.push(root)
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, staleTime: Infinity } },
    })
    client.setQueryData(['task-active-timers', 'task-1'], [])

    act(() => {
      root.render(
        <QueryClientProvider client={client}>
          <TaskSidebar
            task={task()}
            projects={[]}
            accounts={[]}
            onFieldChange={() => {}}
            canEdit={false}
            isDraft
            inlineOnDesktop
          />
        </QueryClientProvider>,
      )
    })

    expect(container.firstElementChild?.className).toContain('lg:grid-cols-2')
    expect(container.firstElementChild?.className).toContain('lg:h-auto')
  })

  it('uses compact icon-led property rows in the desktop inline layout', () => {
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    roots.push(root)
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, staleTime: Infinity } },
    })
    client.setQueryData(['task-active-timers', 'task-1'], [])

    act(() => {
      root.render(
        <QueryClientProvider client={client}>
          <TaskSidebar
            task={task()}
            projects={[]}
            accounts={[]}
            onFieldChange={() => {}}
            canEdit={false}
            inlineOnDesktop
          />
        </QueryClientProvider>,
      )
    })

    const labels = [...container.querySelectorAll('[data-testid="task-property-label"]')]

    expect(labels.map((label) => label.textContent)).toEqual(
      expect.arrayContaining([
        'Assignee',
        'Estimate',
        'Priority',
        'Start',
        'Due',
        'Task type',
        'Tags',
      ]),
    )
    expect(labels.every((label) => label.querySelector('svg'))).toBe(true)
    expect(labels.every((label) => label.className.includes('lg:w-[118px]'))).toBe(true)

    expect(labels.map((label) => label.textContent)).not.toEqual(
      expect.arrayContaining(['Project', 'Deliverable', 'Account']),
    )

    expect(propertyRow(container, 'Assignee').className).toContain('lg:row-start-1')
    expect(propertyRow(container, 'Priority').className).toContain('lg:row-start-1')
    expect(propertyRow(container, 'Start').className).toContain('lg:row-start-2')
    expect(propertyRow(container, 'Due').className).toContain('lg:row-start-2')
    expect(propertyRow(container, 'Estimate').className).toContain('lg:row-start-3')
    expect(container.querySelector('[data-testid="task-time-property"]')?.className).toContain(
      'lg:row-start-3',
    )
    expect(propertyRow(container, 'Task type').className).toContain('lg:row-start-4')
    for (const label of ['Assignee', 'Estimate', 'Task type']) {
      expect(propertyRow(container, label).querySelector('button')?.disabled).toBe(true)
    }
    expect(container.querySelector('[data-testid="task-tags-property"]')?.className).toContain(
      'lg:row-start-4',
    )
  })

  it('keeps logged and remaining time in the timer instead of the property grid', () => {
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    roots.push(root)
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, staleTime: Infinity } },
    })
    client.setQueryData(['task-active-timers', 'task-1'], [])

    act(() => {
      root.render(
        <QueryClientProvider client={client}>
          <TaskSidebar
            task={task()}
            projects={[]}
            accounts={[]}
            onFieldChange={() => {}}
            canEdit={false}
            inlineOnDesktop
          />
        </QueryClientProvider>,
      )
    })

    const labels = [...container.querySelectorAll('[data-testid="task-property-label"]')].map(
      (label) => label.textContent,
    )

    expect(labels).not.toContain('Logged')
    expect(labels).not.toContain('Remaining')
  })
})

function propertyRow(container: HTMLElement, label: string): HTMLElement {
  const propertyLabel = [...container.querySelectorAll('[data-testid="task-property-label"]')].find(
    (candidate) => candidate.textContent === label,
  )
  if (!(propertyLabel?.parentElement instanceof HTMLElement)) {
    throw new Error(`Missing ${label} property row`)
  }
  return propertyLabel.parentElement
}

function task(): TaskInfo {
  return {
    id: 'task-1',
    title: 'Checkout regression',
    description: null,
    status: 'IN_PROGRESS',
    priority: 'HIGH',
    type: 'BUG',
    dueDate: null,
    startDate: null,
    timeEstimate: 3,
    releaseNotes: null,
    demoRecordingUrl: null,
    stepsToReproduce: null,
    reproduceEvidenceUrl: null,
    rootCause: null,
    howItIsFixed: null,
    fixedEvidenceUrl: null,
    isRecurring: false,
    recurringInterval: null,
    assignedToId: 'builder-1',
    assignedById: 'owner-1',
    projectId: 'project-1',
    deliverableId: null,
    accountId: null,
    completedAt: null,
    createdAt: '2026-08-18T00:00:00.000Z',
    updatedAt: '2026-08-18T00:00:00.000Z',
    project: { id: 'project-1', name: 'Portal v2' },
    checklistItems: [],
    tags: [],
    attachments: [],
    timeEntries: [],
  }
}
