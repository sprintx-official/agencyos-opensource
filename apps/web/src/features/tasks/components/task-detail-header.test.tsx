// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { TaskInfo } from '@agencyos/types'
import type { TaskCollaborator } from '../collaboration/task-collaboration-types'
import { TaskDetailSummary, TaskDetailTopBar } from './task-detail-header'
import { exportBugReport } from '../bug-report/export-bug-report'

vi.mock('../bug-report/export-bug-report', () => ({ exportBugReport: vi.fn() }))

const roots: Root[] = []
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
})

describe('task detail header', () => {
  it('exports the displayed bug from the header and More menu only for bug tasks', () => {
    const props = headerProps()
    const task = { ...props.task, type: 'BUG' as const, rootCause: '<p>Current local cause</p>' }
    const container = renderRegion(<TaskDetailTopBar {...props} task={task} />)
    act(() => button(container, 'Export client PDF').click())
    expect(exportBugReport).toHaveBeenLastCalledWith(task)
    act(() => button(container, 'More task actions').click())
    const item = container.querySelector<HTMLButtonElement>('[role="menuitem"]')
    const exportItem = Array.from(
      container.querySelectorAll<HTMLButtonElement>('[role="menuitem"]'),
    ).find((node) => node.textContent === 'Export client PDF')
    expect(item).not.toBeNull()
    act(() => exportItem!.click())
    expect(exportBugReport).toHaveBeenLastCalledWith(task)
    const regular = renderRegion(<TaskDetailTopBar {...props} task={{ ...task, type: 'TASK' }} />)
    expect(regular.querySelector('[aria-label="Export client PDF"]')).toBeNull()
    act(() => button(regular, 'More task actions').click())
    expect(regular.textContent).not.toContain('Export client PDF')
  })

  it('exposes independently placeable top-bar and summary regions', () => {
    const topbar = renderRegion(<TaskDetailTopBar {...headerProps()} />)
    const summary = renderRegion(<TaskDetailSummary {...headerProps()} />)

    expect(topbar.querySelector('[data-testid="task-detail-topbar"]')).not.toBeNull()
    expect(topbar.querySelector('[aria-label="Task title"]')).toBeNull()
    expect(summary.querySelector('[data-testid="task-detail-summary"]')).not.toBeNull()
    expect(summary.querySelector('[aria-label="Task title"]')).not.toBeNull()
    expect(summary.querySelector('[aria-label="Close task"]')).toBeNull()
  })

  it('keeps summary metadata on mobile and moves it into desktop properties', () => {
    const summary = renderRegion(<TaskDetailSummary {...headerProps()} />)
    const metadata = summary.querySelector('[data-testid="task-summary-metadata"]')

    expect(metadata).not.toBeNull()
    expect(metadata?.className).toContain('lg:hidden')
  })

  it('keeps scope, status, save state, and task identity in the top bar', () => {
    const { container } = renderHeader()

    expect(container.querySelector('[data-testid="task-detail-topbar"]')).not.toBeNull()
    expect(container.querySelector('[data-testid="task-detail-summary"]')).not.toBeNull()
    expect(container.querySelector('[aria-label="Task account"]')?.textContent).toContain(
      'Northwind',
    )
    expect(container.querySelector('[aria-label="Task project"]')?.textContent).toContain(
      'Portal v2',
    )
    expect(container.querySelector('[aria-label="Task deliverable"]')?.textContent).toContain('QA')
    expect(
      container.querySelector('[data-testid="task-detail-topbar"]')?.textContent,
    ).not.toContain('Bug')
    expect(container.textContent).toContain('TSK-SK-1')
    expect(container.textContent).toContain('Saved')
    expect(container.querySelector<HTMLInputElement>('input[aria-label="Task title"]')?.value).toBe(
      'Checkout regression',
    )
    expect(container.querySelector('[aria-label="Copy task link"]')).toBeNull()
    act(() => button(container, 'More task actions').click())
    expect(button(container, 'Copy task link')).not.toBeNull()
  })

  it('places remote watcher avatars before the top-bar actions', () => {
    const { container } = renderHeader({
      collaborationStatus: 'live',
      collaborators: watchers,
    })
    const topbar = container.querySelector('[data-testid="task-detail-topbar"]')
    const overflow = button(container, 'Show all 4 watchers')
    const more = button(container, 'More task actions')
    const close = button(container, 'Close task')

    expect(topbar?.contains(overflow)).toBe(true)
    expect(overflow.compareDocumentPosition(more) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(0)
    expect(more.compareDocumentPosition(close) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(0)
    expect(topbar?.textContent).not.toContain('Live')
  })

  it('updates relationships from the editable header scope', () => {
    const onFieldChange = vi.fn()
    const { container } = renderHeader({ onFieldChange })

    act(() => button(container, 'Task account').click())
    act(() => button(document.body, 'Contoso').click())

    expect(onFieldChange).toHaveBeenCalledWith('accountId', 'account-2')
  })

  it('updates status from the accessible status menu', () => {
    const onFieldChange = vi.fn()
    const { container } = renderHeader({ onFieldChange })

    act(() => button(container, 'In Progress').click())
    act(() => button(container, 'In Review').click())

    expect(onFieldChange).toHaveBeenCalledWith('status', 'IN_REVIEW')
  })

  it('edits the title and closes the modal', () => {
    const onTitleChange = vi.fn()
    const onClose = vi.fn()
    const { container } = renderHeader({ onTitleChange, onClose })
    const title = container.querySelector<HTMLInputElement>('input[aria-label="Task title"]')
    if (!title) throw new Error('Missing title input')

    changeInput(title, 'Checkout retry regression')
    act(() => button(container, 'Close task').click())

    expect(onTitleChange).toHaveBeenCalledWith('Checkout retry regression')
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('preserves both title versions when a collaborator changes the title', () => {
    const onTitleChange = vi.fn()
    const titleConflict = {
      draft: 'My title',
      latest: 'Remote title',
      conflicted: true,
      onFocus: vi.fn(),
      onChange: vi.fn(),
      onRemoteTitle: vi.fn(),
      keepMine: vi.fn(() => 'My title'),
      useLatest: vi.fn(() => 'Remote title'),
      onBlur: vi.fn(),
    }
    const summary = renderRegion(
      <TaskDetailSummary
        {...headerProps({
          onTitleChange,
          titleConflict,
          titleCollaborator: {
            clientId: 202,
            id: 'user-2',
            name: 'Second User',
            avatarUrl: null,
            color: '#2563EB',
            activeField: 'title',
          },
        })}
      />,
    )
    const title = summary.querySelector<HTMLInputElement>('[aria-label="Task title"]')
    if (!title) throw new Error('Missing title input')

    expect(title.value).toBe('My title')
    expect(summary.textContent).toContain('Second User')
    expect(summary.textContent).toContain('Remote title')
    act(() => title.dispatchEvent(new FocusEvent('focus', { bubbles: true })))
    changeInput(title, 'Edited draft')
    act(() => button(summary, 'Keep mine').click())
    act(() => button(summary, 'Use latest').click())

    expect(titleConflict.onChange).toHaveBeenCalledWith('Edited draft')
    expect(onTitleChange).toHaveBeenCalledWith('My title')
    expect(titleConflict.useLatest).toHaveBeenCalledOnce()
  })

  it('opens the due date picker and saves the selected date', () => {
    const onFieldChange = vi.fn()
    const { container } = renderHeader({ onFieldChange })
    const dateInput = container.querySelector<HTMLInputElement>('input[type="date"]')
    if (!dateInput) throw new Error('Missing due date input')
    const showPicker = vi.fn()
    Object.defineProperty(dateInput, 'showPicker', { value: showPicker })

    act(() => button(container, 'Add due date').click())
    expect(showPicker).not.toHaveBeenCalled()
    expect(document.querySelector('[data-date-time-picker-panel]')).not.toBeNull()

    const header = document.querySelector<HTMLInputElement>('[placeholder="Date"]')
    if (!header) throw new Error('Missing calendar date entry')
    changeInput(header, '2026-08-30')
    act(() => header.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })))
    expect(onFieldChange).toHaveBeenCalledWith('dueDate', '2026-08-30')
  })
})

function renderHeader(overrides: Partial<React.ComponentProps<typeof TaskDetailTopBar>> = {}) {
  const props = headerProps(overrides)
  return {
    container: renderRegion(
      <>
        <TaskDetailTopBar {...props} />
        <TaskDetailSummary {...props} />
      </>,
    ),
  }
}

function headerProps(
  overrides: Partial<React.ComponentProps<typeof TaskDetailTopBar>> = {},
): React.ComponentProps<typeof TaskDetailTopBar> {
  return {
    task: task(),
    users: [],
    onTitleChange: () => {},
    onFieldChange: () => {},
    onClose: () => {},
    onDelete: () => {},
    saveStatus: 'saved',
    canEdit: true,
    canDelete: true,
    projects: [
      { id: 'project-1', name: 'Portal v2' },
      { id: 'project-2', name: 'Checkout' },
    ],
    accounts: [
      { id: 'account-1', name: 'Northwind' },
      { id: 'account-2', name: 'Contoso' },
    ],
    deliverables: [
      { id: 'deliverable-1', name: 'QA' },
      { id: 'deliverable-2', name: 'Launch' },
    ],
    ...overrides,
  }
}

function renderRegion(region: React.ReactNode) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)

  act(() => {
    root.render(region)
  })

  return container
}

function changeInput(input: HTMLInputElement, value: string) {
  act(() => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
    setter?.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

function button(container: HTMLElement, label: string) {
  const match = [...container.querySelectorAll('button')].find(
    (candidate) =>
      candidate.textContent?.trim() === label || candidate.getAttribute('aria-label') === label,
  )
  if (!match) throw new Error(`Missing ${label} button`)
  return match as HTMLButtonElement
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
    deliverableId: 'deliverable-1',
    accountId: 'account-1',
    completedAt: null,
    createdAt: '2026-08-18T00:00:00.000Z',
    updatedAt: '2026-08-18T00:00:00.000Z',
    project: { id: 'project-1', name: 'Portal v2' },
    account: { id: 'account-1', name: 'Northwind' },
    deliverable: { id: 'deliverable-1', name: 'QA' },
    checklistItems: [],
    tags: [],
    attachments: [],
    timeEntries: [],
  }
}

const watchers: TaskCollaborator[] = [
  {
    clientId: 202,
    id: 'user-2',
    name: 'Second User',
    avatarUrl: null,
    color: '#2563EB',
    activeField: 'description',
  },
  {
    clientId: 303,
    id: 'user-3',
    name: 'Third User',
    avatarUrl: null,
    color: '#DC2626',
    activeField: null,
  },
  {
    clientId: 404,
    id: 'user-4',
    name: 'Fourth User',
    avatarUrl: null,
    color: '#16A34A',
    activeField: null,
  },
  {
    clientId: 505,
    id: 'user-5',
    name: 'Fifth User',
    avatarUrl: null,
    color: '#9333EA',
    activeField: null,
  },
]
