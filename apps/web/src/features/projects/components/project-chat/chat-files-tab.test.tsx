// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

vi.mock('@/features/files', () => ({
  Files: ({ projectId, embedded }: { projectId?: string | null; embedded?: boolean }) => (
    <div data-testid="project" data-project={projectId ?? ''} data-embedded={String(!!embedded)} />
  ),
}))

vi.mock('./media-grid', () => ({
  MediaGrid: ({ scope }: { scope: { conversationId: string } }) => (
    <div data-testid="media" data-conversation={scope.conversationId} />
  ),
}))

vi.mock('./files-list', () => ({
  FilesList: ({ scope }: { scope: { conversationId: string } }) => (
    <div data-testid="files" data-conversation={scope.conversationId} />
  ),
}))

vi.mock('./links-list', () => ({
  LinksList: ({ scope }: { scope: { conversationId: string } }) => (
    <div data-testid="links" data-conversation={scope.conversationId} />
  ),
}))

import { ChatFilesTab } from './chat-files-tab'

const roots: Root[] = []

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
})

function render() {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)
  act(() => root.render(<ChatFilesTab projectId="project-1" conversationId="conv-1" />))
  return container
}

function subTab(container: HTMLElement, label: string) {
  return Array.from(container.querySelectorAll('button')).find(
    (button) => button.textContent === label,
  ) as HTMLButtonElement
}

describe('ChatFilesTab', () => {
  it('opens on the embedded project file library', () => {
    const container = render()
    const project = container.querySelector('[data-testid="project"]')

    expect(project?.getAttribute('data-project')).toBe('project-1')
    expect(project?.getAttribute('data-embedded')).toBe('true')
    expect(container.querySelector('[data-testid="files"]')).toBeNull()
  })

  it('switches to the chat media library scoped to the conversation', () => {
    const container = render()

    act(() => subTab(container, 'Chat files').click())
    expect(
      container.querySelector('[data-testid="files"]')?.getAttribute('data-conversation'),
    ).toBe('conv-1')
    expect(container.querySelector('[data-testid="project"]')).toBeNull()

    act(() => subTab(container, 'Chat media').click())
    expect(container.querySelector('[data-testid="media"]')).not.toBeNull()
    expect(container.querySelector('[data-testid="files"]')).toBeNull()

    act(() => subTab(container, 'Chat links').click())
    expect(container.querySelector('[data-testid="links"]')).not.toBeNull()
    expect(container.querySelector('[data-testid="media"]')).toBeNull()

    act(() => subTab(container, 'Project files').click())
    expect(container.querySelector('[data-testid="project"]')).not.toBeNull()
  })
})
