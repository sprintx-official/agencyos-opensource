// @vitest-environment jsdom

import { act, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  get: vi.fn((url: string) => {
    if (url === '/tasks/task-1') {
      return Promise.resolve({
        data: {
          data: {
            id: 'task-1',
            title: 'Collaborative task',
            assignedById: 'user-2',
            assignedToId: 'user-2',
            projectId: 'project-1',
            accountId: null,
          },
        },
      })
    }
    return Promise.resolve({ data: { data: [], nextCursor: null } })
  }),
  navigate: vi.fn(),
  collaboration: {
    document: {} as never,
    provider: {} as never,
    status: 'live' as const,
    collaborators: [
      {
        clientId: 202,
        id: 'user-2',
        name: 'Second User',
        avatarUrl: null,
        color: '#2563EB',
        activeField: 'description',
      },
    ],
    setActiveField: vi.fn(),
  },
}))

vi.mock('@/shared/lib/api', () => ({
  api: {
    get: mocks.get,
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
  SOCKET_URL: 'http://localhost',
}))

vi.mock('@/shared/lib/auth', () => ({
  useAuthStore: (selector: (state: unknown) => unknown) =>
    selector({
      accessToken: 'token',
      user: {
        id: 'user-1',
        email: 'user-1@example.com',
        firstName: 'First',
        lastName: 'User',
        role: 'BUILDER',
        status: 'ACTIVE',
      },
    }),
}))

vi.mock('react-router', async (importOriginal) => {
  const original = await importOriginal<typeof import('react-router')>()
  return {
    ...original,
    useParams: () => ({ taskId: 'task-1' }),
    useNavigate: () => mocks.navigate,
    useLocation: () => ({ state: null }),
  }
})

vi.mock('./collaboration/task-collaboration-provider', () => ({
  TaskCollaborationProvider: ({ children }: { children: ReactNode }) => children,
}))

vi.mock('./collaboration/task-collaboration-context', () => ({
  useTaskCollaboration: () => mocks.collaboration,
}))

vi.mock('@/shared/hooks/use-led-member-ids', () => ({
  useLedMemberIds: () => new Set<string>(),
}))

vi.mock('./components/task-detail-content', () => ({
  TaskDetailContent: ({
    canEdit,
    collaboration,
  }: {
    canEdit: boolean
    collaboration?: unknown
  }) => (
    <div
      data-testid="content-permission"
      data-can-edit={canEdit}
      data-collaborative={Boolean(collaboration)}
    />
  ),
}))
vi.mock('./components/task-sidebar', () => ({
  TaskSidebar: ({ canEdit }: { canEdit: boolean }) => (
    <div data-testid="sidebar-permission" data-can-edit={canEdit} />
  ),
}))

import TaskDetailModal from './task-detail-modal'

const roots: Root[] = []
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
  vi.clearAllMocks()
})

describe('TaskDetailModal collaboration', () => {
  it('keeps task fields and comments editable while collaborators are present', async () => {
    const root = createRoot(document.createElement('div'))
    roots.push(root)
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })

    await act(async () => {
      root.render(
        <QueryClientProvider client={client}>
          <TaskDetailModal />
        </QueryClientProvider>,
      )
      await new Promise((resolve) => setTimeout(resolve, 0))
    })
    await act(async () => new Promise((resolve) => setTimeout(resolve, 0)))

    const editor = document.querySelector<HTMLElement>('.chat-editor-content')
    const topbar = document.querySelector('[data-testid="task-detail-topbar"]')
    expect(editor).not.toBeNull()
    expect(topbar).not.toBeNull()
    expect(editor?.getAttribute('contenteditable')).toBe('true')
    expect(
      topbar?.querySelector('[aria-label="Second User editing description"]') ?? null,
    ).not.toBeNull()
    expect(document.body.textContent).not.toContain('Live')
    expect(document.body.textContent).not.toContain('is editing this task')
    expect(
      document.querySelector('[data-testid="content-permission"]')?.getAttribute('data-can-edit'),
    ).toBe('true')
    expect(
      document
        .querySelector('[data-testid="content-permission"]')
        ?.getAttribute('data-collaborative'),
    ).toBe('true')
    expect(
      document.querySelector('[data-testid="sidebar-permission"]')?.getAttribute('data-can-edit'),
    ).toBe('true')
  })
})
