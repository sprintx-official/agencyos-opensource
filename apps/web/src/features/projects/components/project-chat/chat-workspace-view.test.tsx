// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

vi.mock('@/features/tasks/components/tasks-workspace', () => ({
  TasksWorkspace: ({ projectId, assignedToId }: { projectId?: string; assignedToId?: string }) => (
    <div data-testid="tasks" data-project={projectId ?? ''} data-assignee={assignedToId ?? ''} />
  ),
}))

vi.mock('@/features/blockers/components/blockers-workspace', () => ({
  BlockersWorkspace: ({
    projectId,
    assignedToId,
  }: {
    projectId?: string
    assignedToId?: string
  }) => (
    <div data-testid="blockers" data-project={projectId ?? ''} data-assignee={assignedToId ?? ''} />
  ),
}))

vi.mock('@/features/docs/components/docs-entity-tab', () => ({
  DocsEntityTab: ({ entityId }: { entityId: string }) => (
    <div data-testid="docs" data-entity={entityId} />
  ),
}))

vi.mock('./chat-deliverables-tab', () => ({
  ChatDeliverablesTab: ({ projectId }: { projectId: string }) => (
    <div data-testid="deliverables" data-project={projectId} />
  ),
}))

vi.mock('./chat-files-tab', () => ({
  ChatFilesTab: ({ projectId, conversationId }: { projectId: string; conversationId: string }) => (
    <div data-testid="files" data-project={projectId} data-conversation={conversationId} />
  ),
}))

import { ChatWorkspaceView } from './chat-workspace-view'

const roots: Root[] = []

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
})

function render(element: React.ReactElement) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)
  act(() => root.render(element))
  return container
}

describe('ChatWorkspaceView', () => {
  it('scopes a project conversation by project', () => {
    const container = render(<ChatWorkspaceView view="tasks" projectId="project-1" />)
    const tasks = container.querySelector('[data-testid="tasks"]')

    expect(tasks?.getAttribute('data-project')).toBe('project-1')
    expect(tasks?.getAttribute('data-assignee')).toBe('')
  })

  it('scopes DM tasks to the other member', () => {
    const container = render(<ChatWorkspaceView view="tasks" dmUserId="user-9" />)
    const tasks = container.querySelector('[data-testid="tasks"]')

    expect(tasks?.getAttribute('data-assignee')).toBe('user-9')
    expect(tasks?.getAttribute('data-project')).toBe('')
  })

  it('scopes DM blockers to the other member', () => {
    const container = render(<ChatWorkspaceView view="blockers" dmUserId="user-9" />)

    expect(container.querySelector('[data-testid="blockers"]')?.getAttribute('data-assignee')).toBe(
      'user-9',
    )
  })

  it('renders project-only views for a project', () => {
    expect(
      render(<ChatWorkspaceView view="docs" projectId="project-1" />).querySelector(
        '[data-testid="docs"]',
      ),
    ).not.toBeNull()
    expect(
      render(<ChatWorkspaceView view="deliverables" projectId="project-1" />).querySelector(
        '[data-testid="deliverables"]',
      ),
    ).not.toBeNull()
  })

  it('scopes the files view to both the project and the conversation', () => {
    const container = render(
      <ChatWorkspaceView view="files" projectId="project-1" conversationId="conv-1" />,
    )
    const files = container.querySelector('[data-testid="files"]')

    expect(files?.getAttribute('data-project')).toBe('project-1')
    expect(files?.getAttribute('data-conversation')).toBe('conv-1')
  })

  it('renders nothing for project-only views without a project', () => {
    expect(render(<ChatWorkspaceView view="docs" dmUserId="user-9" />).innerHTML).toBe('')
    expect(render(<ChatWorkspaceView view="deliverables" dmUserId="user-9" />).innerHTML).toBe('')
    expect(
      render(<ChatWorkspaceView view="files" dmUserId="user-9" conversationId="conv-1" />)
        .innerHTML,
    ).toBe('')
  })

  it('renders nothing for the files view without a conversation', () => {
    expect(render(<ChatWorkspaceView view="files" projectId="project-1" />).innerHTML).toBe('')
  })
})
