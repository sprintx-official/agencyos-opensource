// @vitest-environment jsdom

import { act, useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { TaskInfo, TaskType } from '@agencyos/types'

vi.mock('@/features/docs/editor', () => ({
  DocumentRichEditor: ({
    content,
    placeholder,
    minHeight,
    collaboration,
    loading,
  }: {
    content: string
    placeholder: string
    minHeight: string
    collaboration?: { field: string }
    loading?: boolean
  }) => (
    <div
      data-placeholder={placeholder}
      data-min-height={minHeight}
      data-collaboration-field={collaboration?.field}
      data-loading={loading ? 'true' : undefined}
    >
      {content}
    </div>
  ),
}))

import { TaskDetailContent } from './task-detail-content'
import { getBugRepairProgress } from './task-detail-progress'
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const roots: Root[] = []

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
})

describe('TaskDetailContent', () => {
  it('shows the complete task workspace without tabs', () => {
    const { container } = renderContent(task('TASK'))

    expect(sectionNames(container)).toEqual(['Description', 'Release notes', 'Demo recording'])
    expect(button(container, 'Create checklist')).not.toBeNull()
    expect(button(container, 'Attach file')).not.toBeNull()
    expect(container.textContent).not.toContain('Activity feed')
    expect(container.textContent).not.toContain('Repair path')
    expect(
      container.querySelector('[data-detail-section="Demo recording"] label')?.className,
    ).toContain('sr-only')
  })

  it('reveals empty optional task sections from compact actions', () => {
    const { container } = renderContent({
      ...task('TASK'),
      releaseNotes: null,
      demoRecordingUrl: null,
      checklistItems: [],
      attachments: [],
    })

    expect(sectionNames(container)).toEqual(['Description'])
    expect(optionalActionNames(container)).toEqual([
      'Add release notes',
      'Add demo recording',
      'Create checklist',
      'Attach file',
    ])

    act(() => button(container, 'Add release notes').click())
    act(() => button(container, 'Add demo recording').click())
    act(() => button(container, 'Create checklist').click())
    act(() => button(container, 'Attach file').click())

    expect(sectionNames(container)).toEqual([
      'Description',
      'Release notes',
      'Demo recording',
      'Checklist',
      'Files',
    ])
  })

  it('maximizes and restores the description editor', () => {
    const container = renderFocusedContent()

    expect(button(container, 'Maximize description').className).toContain('opacity-0')
    act(() => button(container, 'Maximize description').click())

    expect(container.querySelector('[data-editor-focus]')?.getAttribute('data-editor-focus')).toBe(
      'description',
    )
    expect(sectionNames(container)).toEqual(['Description'])
    expect(
      container
        .querySelector('[data-placeholder="Describe the task, or type / for commands..."]')
        ?.getAttribute('data-min-height'),
    ).toContain('100vh')
    expect(button(container, 'Minimize description').className).not.toContain('opacity-0')

    act(() => button(container, 'Minimize description').click())
    expect(sectionNames(container)).toEqual(['Description', 'Release notes', 'Demo recording'])
    expect(button(container, 'Create checklist')).not.toBeNull()
    expect(button(container, 'Attach file')).not.toBeNull()
  })

  it('maximizes the release-notes editor', () => {
    const container = renderFocusedContent()

    act(() => button(container, 'Maximize release notes').click())

    expect(container.querySelector('[data-editor-focus]')?.getAttribute('data-editor-focus')).toBe(
      'releaseNotes',
    )
    expect(sectionNames(container)).toEqual(['Release notes'])
    expect(button(container, 'Minimize release notes')).not.toBeNull()
  })

  it('expands and collapses long description and release-notes content', () => {
    const longContent = `<p>${'A detailed update '.repeat(30)}</p>`
    const { container } = renderContent({
      ...task('TASK'),
      description: longContent,
      releaseNotes: longContent,
    })

    expect(button(container, 'Expand description').className).toContain('h-6')
    expect(container.querySelector('[data-editor-disclosure="description"]')?.className).toContain(
      'md:-mb-5',
    )
    expect(button(container, 'Expand release notes')).not.toBeNull()

    act(() => button(container, 'Expand description').click())
    expect(button(container, 'Collapse description')).not.toBeNull()
    expect(button(container, 'Expand release notes')).not.toBeNull()

    act(() => button(container, 'Collapse description').click())
    expect(button(container, 'Expand description')).not.toBeNull()
  })

  it('does not add disclosure controls to short editor content', () => {
    const { container } = renderContent(task('TASK'))

    expect(container.querySelector('[aria-label="Expand description"]')).toBeNull()
    expect(container.querySelector('[aria-label="Expand release notes"]')).toBeNull()
  })

  it('shows the staged bug workflow from existing task fields', () => {
    const { container } = renderContent(task('BUG'))

    expect(container.textContent).toContain('Repair path')
    expect(container.textContent).toContain('3 of 5 complete')
    expect(sectionNames(container)).toEqual([
      'Steps to reproduce',
      'Proof it happens',
      'Root cause',
      'The fix',
      'Verification',
    ])
    act(() => button(container, 'Attach file').click())
    expect(sectionNames(container).at(-1)).toBe('Files')
    expect(container.textContent).not.toContain('Activity feed')
    expect(container.textContent).not.toContain('Description')
  })

  it('marks a bug verified through the existing done status', () => {
    const onFieldChange = vi.fn()
    const { container } = renderContent(task('BUG'), onFieldChange)

    act(() => button(container, 'Mark verified').click())

    expect(onFieldChange).toHaveBeenCalledWith('status', 'DONE')
  })

  it('loads the description only, until its content is synced', () => {
    const collaboration = {
      document: {} as never,
      provider: {} as never,
      status: 'connecting' as const,
      user: {
        id: 'user-1',
        name: 'First User',
        avatarUrl: null,
        color: '#DC2626',
      },
      setActiveField: vi.fn(),
    }
    const { container } = renderContent(task('TASK'), vi.fn(), collaboration)

    expect(
      container
        .querySelector('[data-collaboration-field="description"]')
        ?.getAttribute('data-loading'),
    ).toBe('true')
    expect(
      container
        .querySelector('[data-collaboration-field="releaseNotes"]')
        ?.getAttribute('data-loading'),
    ).toBeNull()
  })

  it('does not show the loader once collaboration is live', () => {
    const collaboration = {
      document: {} as never,
      provider: {} as never,
      status: 'live' as const,
      user: {
        id: 'user-1',
        name: 'First User',
        avatarUrl: null,
        color: '#DC2626',
      },
      setActiveField: vi.fn(),
    }
    const { container } = renderContent(task('TASK'), vi.fn(), collaboration)

    expect(
      container
        .querySelector('[data-collaboration-field="description"]')
        ?.getAttribute('data-loading'),
    ).toBeNull()
  })

  it('binds all five rich-text fields to their named collaboration fragments', () => {
    const collaboration = {
      document: {} as never,
      provider: {} as never,
      user: {
        id: 'user-1',
        name: 'First User',
        avatarUrl: null,
        color: '#DC2626',
      },
      setActiveField: vi.fn(),
    }
    const taskContainer = renderContent(task('TASK'), vi.fn(), collaboration).container
    const bugContainer = renderContent(task('BUG'), vi.fn(), collaboration).container
    const fields = [
      ...taskContainer.querySelectorAll('[data-collaboration-field]'),
      ...bugContainer.querySelectorAll('[data-collaboration-field]'),
    ]
      .map((editor) => editor.getAttribute('data-collaboration-field'))
      .filter(Boolean)

    expect(fields).toEqual([
      'description',
      'releaseNotes',
      'stepsToReproduce',
      'rootCause',
      'howItIsFixed',
    ])
    const description = taskContainer.querySelector('[data-collaboration-field="description"]')
    act(() => description?.dispatchEvent(new FocusEvent('focusin', { bubbles: true })))
    act(() => description?.dispatchEvent(new FocusEvent('focusout', { bubbles: true })))
    expect(collaboration.setActiveField).toHaveBeenNthCalledWith(1, 'description')
    expect(collaboration.setActiveField).toHaveBeenNthCalledWith(2, null)
  })
})

describe('getBugRepairProgress', () => {
  it('derives progress from investigation, fix, and done fields', () => {
    expect(getBugRepairProgress(task('BUG'))).toEqual({ completed: 3, current: 3 })
    expect(
      getBugRepairProgress({
        ...task('BUG'),
        howItIsFixed: '<p>Preserve the discount in the retry payload</p>',
        status: 'DONE',
      }),
    ).toEqual({ completed: 5, current: 4 })
  })
})

function renderContent(
  taskInfo: TaskInfo,
  onFieldChange = vi.fn(),
  collaboration?: React.ComponentProps<typeof TaskDetailContent>['collaboration'],
) {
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
        <TaskDetailContent
          task={taskInfo}
          onFieldChange={onFieldChange}
          canEdit
          collaboration={collaboration}
        />
      </QueryClientProvider>,
    )
  })

  return { container }
}

function renderFocusedContent() {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })

  function FocusHarness() {
    const [focusedEditor, setFocusedEditor] = useState<'description' | 'releaseNotes' | null>(null)
    return (
      <TaskDetailContent
        task={task('TASK')}
        onFieldChange={() => {}}
        canEdit
        focusedEditor={focusedEditor}
        onFocusedEditorChange={setFocusedEditor}
      />
    )
  }

  act(() => {
    root.render(
      <QueryClientProvider client={queryClient}>
        <FocusHarness />
      </QueryClientProvider>,
    )
  })

  return container
}

function sectionNames(container: HTMLElement) {
  return [...container.querySelectorAll('[data-detail-section]')].map((section) =>
    section.getAttribute('data-detail-section'),
  )
}

function optionalActionNames(container: HTMLElement) {
  return [...container.querySelectorAll('[data-empty-section-action]')].map((action) =>
    action.textContent?.trim(),
  )
}

function button(container: HTMLElement, label: string) {
  const match = [...container.querySelectorAll('button')].find(
    (candidate) =>
      candidate.textContent?.trim() === label || candidate.getAttribute('aria-label') === label,
  )
  if (!match) throw new Error(`Missing ${label} button`)
  return match as HTMLButtonElement
}

function task(type: TaskType): TaskInfo {
  return {
    id: 'task-1',
    title: 'Checkout total ignores the discount code on retry',
    description: '<p>Keep the retry stable.</p>',
    status: 'IN_PROGRESS',
    priority: 'HIGH',
    type,
    dueDate: null,
    startDate: null,
    timeEstimate: 3,
    releaseNotes: '<p>Discounts now survive retries.</p>',
    demoRecordingUrl: 'https://example.com/demo',
    stepsToReproduce: '<p>Retry a declined payment.</p>',
    reproduceEvidenceUrl: 'https://example.com/reproduce',
    rootCause: '<p>The retry payload dropped the discount.</p>',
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
    attachments: [],
    timeEntries: [],
  }
}
