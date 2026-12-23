// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { MessageToTaskDraft } from '@/features/message-to-task/message-to-task-store'
import type { TaskStatus } from '@agencyos/types'

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
}))

vi.mock('@/shared/lib/api', () => ({
  api: { get: mocks.get, post: mocks.post },
  extractErrorMessage: (error: unknown, fallback: string) =>
    error instanceof Error ? error.message : fallback,
}))
vi.mock('@/shared/lib/auth', () => ({
  useAuthStore: (
    selector: (state: {
      user: {
        id: string
        firstName: string
        lastName: string
        avatarUrl: null
        role: string
      }
    }) => unknown,
  ) =>
    selector({
      user: {
        id: 'user-1',
        firstName: 'Test',
        lastName: 'User',
        avatarUrl: null,
        role: 'BUILDER',
      },
    }),
}))
vi.mock('sonner', () => ({
  toast: { success: mocks.success, error: mocks.error },
}))
vi.mock('@/shared/components/modal', () => ({
  Modal: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}))
vi.mock('./task-header', () => ({
  TaskHeader: ({
    task,
    onTitleChange,
    onFieldChange,
  }: {
    task: { status: TaskStatus }
    onTitleChange: (title: string) => void
    onFieldChange: (key: string, value: unknown) => void
  }) => (
    <>
      <span data-testid="draft-status">{task.status}</span>
      <button type="button" onClick={() => onTitleChange('Regression task')}>
        Set title
      </button>
      <button type="button" onClick={() => onFieldChange('type', 'BUG')}>
        Set bug type
      </button>
      <button type="button" onClick={() => onFieldChange('status', 'IN_REVIEW')}>
        Change status
      </button>
    </>
  ),
}))
vi.mock('./work-tab', () => ({
  WorkTab: ({
    onStepsToReproduceChange,
    onReproduceEvidenceUrlChange,
    onRootCauseChange,
  }: {
    onStepsToReproduceChange?: (html: string) => void
    onReproduceEvidenceUrlChange?: (url: string) => void
    onRootCauseChange?: (html: string) => void
  }) => (
    <button
      type="button"
      onClick={() => {
        onStepsToReproduceChange?.('<p>Open settings</p>')
        onReproduceEvidenceUrlChange?.('https://example.com/reproduce')
        onRootCauseChange?.('<p>Stale cache</p>')
      }}
    >
      Set bug work
    </button>
  ),
}))
vi.mock('./task-sidebar', () => ({
  TaskSidebar: () => null,
}))

import { TaskCreateModal } from './task-create-modal'

const roots: Root[] = []

beforeEach(() => {
  vi.clearAllMocks()
  mocks.get.mockResolvedValue({ data: { data: [] } })
  mocks.post.mockImplementation(() => new Promise(() => {}))
})

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
})

describe('TaskCreateModal', () => {
  it('defaults general creation to To Do and allows changing a column-selected status', async () => {
    const defaultContainer = renderModal()
    expect(defaultContainer.querySelector('[data-testid="draft-status"]')?.textContent).toBe('TODO')
    const container = renderModal(undefined, () => {}, 'IN_PROGRESS')
    act(() => {
      button(container, 'Set title').click()
      button(container, 'Change status').click()
    })
    await act(async () => {
      button(container, 'Create Task').click()
      await Promise.resolve()
    })
    expect(mocks.post).toHaveBeenCalledWith(
      '/tasks',
      expect.objectContaining({ status: 'IN_REVIEW' }),
    )
  })

  it.each(['TODO', 'IN_PROGRESS', 'IN_REVIEW', 'DONE'] as const)(
    'shows and submits the initial %s status',
    async (status) => {
      const container = renderModal(undefined, () => {}, status)
      expect(container.querySelector('[data-testid="draft-status"]')?.textContent).toBe(status)
      act(() => button(container, 'Set title').click())
      await act(async () => {
        button(container, 'Create Task').click()
        await Promise.resolve()
      })
      expect(mocks.post).toHaveBeenCalledWith('/tasks', expect.objectContaining({ status }))
    },
  )

  it('submits only once when create is clicked twice before the pending state renders', async () => {
    const container = renderModal()

    act(() => button(container, 'Set title').click())
    await act(async () => {
      const createButton = button(container, 'Create Task')
      createButton.click()
      createButton.click()
      await Promise.resolve()
    })

    expect(mocks.post).toHaveBeenCalledTimes(1)
  })

  it('allows another submission after the first request fails', async () => {
    mocks.post.mockRejectedValueOnce(new Error('Network error'))
    const container = renderModal()

    act(() => button(container, 'Set title').click())
    await act(async () => {
      button(container, 'Create Task').click()
      await Promise.resolve()
    })
    await act(async () => {
      button(container, 'Create Task').click()
      await Promise.resolve()
    })

    expect(mocks.post).toHaveBeenCalledTimes(2)
  })

  it('shows the API message when task creation is rejected', async () => {
    mocks.post.mockRejectedValueOnce(
      new Error('Tasks cannot be created in completed or cancelled deliverables'),
    )
    const container = renderModal()

    act(() => button(container, 'Set title').click())
    await act(async () => {
      button(container, 'Create Task').click()
      await Promise.resolve()
    })

    expect(mocks.error).toHaveBeenCalledWith(
      'Tasks cannot be created in completed or cancelled deliverables',
    )
  })

  it('submits bug investigation fields when creating a bug task', async () => {
    const container = renderModal()

    act(() => {
      button(container, 'Set title').click()
      button(container, 'Set bug type').click()
      button(container, 'Set bug work').click()
    })
    await act(async () => {
      button(container, 'Create Task').click()
      await Promise.resolve()
    })

    expect(mocks.post).toHaveBeenCalledWith('/tasks', {
      title: 'Regression task',
      description: null,
      dueDate: null,
      startDate: null,
      priority: 'MEDIUM',
      type: 'BUG',
      status: 'TODO',
      assignedToId: 'user-1',
      projectId: null,
      deliverableId: null,
      accountId: null,
      timeEstimate: null,
      isRecurring: false,
      recurringInterval: null,
      stepsToReproduce: '<p>Open settings</p>',
      reproduceEvidenceUrl: 'https://example.com/reproduce',
      rootCause: '<p>Stale cache</p>',
    })
  })

  it('creates a task with the prefilled message description, project, and attachment', async () => {
    mocks.post.mockResolvedValue({ data: { data: { id: 'task-1' } } })
    const onClose = vi.fn()
    const container = renderModal(messageDraft(), onClose)

    act(() => button(container, 'Set title').click())
    await act(async () => {
      button(container, 'Create Task').click()
      await vi.waitFor(() => expect(mocks.post).toHaveBeenCalledTimes(2))
    })

    expect(mocks.post).toHaveBeenNthCalledWith(
      1,
      '/tasks',
      expect.objectContaining({
        description: '<p>Prepare launch</p>',
        projectId: 'project-1',
      }),
    )
    expect(mocks.post).toHaveBeenNthCalledWith(2, '/tasks/task-1/attachments', {
      attachmentId: 'file-1',
    })
    expect(mocks.success).toHaveBeenCalledWith('Task created')
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('does not link a message attachment removed from the draft', async () => {
    mocks.post.mockResolvedValue({ data: { data: { id: 'task-1' } } })
    const container = renderModal(messageDraft())

    act(() => {
      button(container, 'Remove brief.pdf').click()
      button(container, 'Set title').click()
    })
    await act(async () => {
      button(container, 'Create Task').click()
      await vi.waitFor(() => expect(mocks.success).toHaveBeenCalledWith('Task created'))
    })

    expect(mocks.post).toHaveBeenCalledTimes(1)
  })

  it('reports partial success when a message attachment cannot be linked', async () => {
    mocks.post.mockImplementation((url: string) =>
      url === '/tasks'
        ? Promise.resolve({ data: { data: { id: 'task-1' } } })
        : Promise.reject(new Error('Link failed')),
    )
    const onClose = vi.fn()
    const container = renderModal(messageDraft(), onClose)

    act(() => button(container, 'Set title').click())
    await act(async () => {
      button(container, 'Create Task').click()
      await vi.waitFor(() =>
        expect(mocks.error).toHaveBeenCalledWith(
          'Task created, but 1 attachment could not be linked',
        ),
      )
    })

    expect(onClose).toHaveBeenCalledOnce()
    expect(mocks.success).not.toHaveBeenCalled()
  })
})

function messageDraft(): MessageToTaskDraft {
  return {
    description: '<p>Prepare launch</p>',
    projectId: 'project-1',
    attachments: [
      {
        id: 'file-1',
        fileName: 'brief.pdf',
        fileSize: 42,
        mimeType: 'application/pdf',
      },
    ],
  }
}

function renderModal(
  initialValues?: MessageToTaskDraft,
  onClose = () => {},
  initialStatus?: TaskStatus,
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
        <TaskCreateModal
          onClose={onClose}
          initialValues={initialValues}
          initialStatus={initialStatus}
        />
      </QueryClientProvider>,
    )
  })
  return container
}

function button(container: HTMLElement, label: string) {
  const match = [...container.querySelectorAll('button')].find(
    (candidate) =>
      candidate.textContent?.trim() === label || candidate.getAttribute('aria-label') === label,
  )
  if (!match) throw new Error(`Missing ${label} button`)
  return match as HTMLButtonElement
}
