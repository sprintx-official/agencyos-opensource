// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { TaskInfo, TaskType } from '@agencyos/types'

vi.mock('@/features/docs/editor', () => ({
  DocumentRichEditor: ({ content, placeholder }: { content: string; placeholder: string }) => (
    <div data-placeholder={placeholder}>{content}</div>
  ),
}))

import { WorkTab } from './work-tab'

const roots: Root[] = []

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
})

describe('WorkTab', () => {
  it('shows only bug investigation fields for bug tasks', () => {
    const container = renderWorkTab(task('BUG'))

    expect(container.textContent).toContain('Steps to Reproduce')
    expect(container.textContent).toContain('Reproduce Evidence')
    expect(container.textContent).toContain('Root Cause')
    expect(container.textContent).not.toContain('Completion Checklist')
    expect(
      container.querySelector('[data-placeholder="Describe the task, or type / for commands..."]'),
    ).toBeNull()
  })

  it.each(['TASK', 'CLIENT_REQUEST'] as const)('keeps generic work fields for %s tasks', (type) => {
    const container = renderWorkTab(task(type))

    expect(
      container.querySelector('[data-placeholder="Describe the task, or type / for commands..."]'),
    ).not.toBeNull()
    expect(container.textContent).toContain('Completion Checklist')
    expect(container.textContent).not.toContain('Steps to Reproduce')
    expect(container.textContent).not.toContain('Reproduce Evidence')
    expect(container.textContent).not.toContain('Root Cause')
  })
})

function renderWorkTab(taskInfo: TaskInfo) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })

  act(() => {
    root.render(
      <QueryClientProvider client={queryClient}>
        <WorkTab
          task={taskInfo}
          onDescriptionChange={() => {}}
          onStepsToReproduceChange={() => {}}
          onReproduceEvidenceUrlChange={() => {}}
          onRootCauseChange={() => {}}
          canEdit
        />
      </QueryClientProvider>,
    )
  })
  return container
}

function task(type: TaskType): TaskInfo {
  return {
    id: 'task-1',
    title: 'Settings regression',
    description: '<p>Generic description</p>',
    status: 'TODO',
    priority: 'MEDIUM',
    type,
    dueDate: null,
    startDate: null,
    timeEstimate: null,
    releaseNotes: null,
    demoRecordingUrl: null,
    stepsToReproduce: '<p>Open settings</p>',
    reproduceEvidenceUrl: 'https://example.com/reproduce',
    rootCause: '<p>Stale cache</p>',
    howItIsFixed: null,
    fixedEvidenceUrl: null,
    isRecurring: false,
    recurringInterval: null,
    assignedToId: 'builder-1',
    assignedById: 'owner-1',
    projectId: null,
    deliverableId: null,
    accountId: null,
    completedAt: null,
    createdAt: '2026-08-18T00:00:00.000Z',
    updatedAt: '2026-08-18T00:00:00.000Z',
    checklistItems: [],
  }
}
