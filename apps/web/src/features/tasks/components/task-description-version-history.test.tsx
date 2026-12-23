// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { EditorView } from '@tiptap/pm/view'
import type { TaskInfo } from '../types'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  historyProps: vi.fn(),
  onHistory: vi.fn(),
}))

vi.mock('@/features/version-history', () => ({
  VersionHistoryView: (props: unknown) => {
    mocks.historyProps(props)
    return <div>History view</div>
  },
}))

vi.mock('@/shared/components/popover', () => ({ Popover: () => null }))

vi.mock('./completion-checklist', () => ({ CompletionChecklist: () => null }))
vi.mock('./files-tab', () => ({ FilesTab: () => null }))

import { TaskDescriptionVersionHistory } from './task-description-version-history'
import { TaskDetailContent } from './task-detail-content'
import { TaskDetailMoreMenu } from './task-detail-more-menu'

const roots: Root[] = []
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

beforeEach(() => vi.clearAllMocks())

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
  vi.restoreAllMocks()
})

describe('task description version history entry points', () => {
  it('opens from the description action and right-click menu alongside block editing', async () => {
    const container = render(
      <TaskDetailContent
        task={task}
        onFieldChange={vi.fn()}
        canEdit
        focusedEditor="description"
        onDescriptionHistory={mocks.onHistory}
      />,
    )

    act(() => button(container, 'View description history').click())
    expect(mocks.onHistory).toHaveBeenCalledOnce()

    await act(async () => {})
    const editor = container.querySelector('.ProseMirror')
    if (!(editor instanceof HTMLElement)) throw new Error('Missing description editor')
    vi.spyOn(EditorView.prototype, 'posAtCoords').mockReturnValue({ pos: 1, inside: 0 })
    act(() =>
      editor.dispatchEvent(
        new MouseEvent('contextmenu', { bubbles: true, clientX: 40, clientY: 60 }),
      ),
    )
    expect(button(document.body, 'Heading 4')).toBeDefined()
    act(() => button(document.body, 'Description history').click())
    expect(mocks.onHistory).toHaveBeenCalledTimes(2)
  })

  it('opens from the task More menu', () => {
    const container = render(
      <TaskDetailMoreMenu
        onCopy={vi.fn()}
        onDelete={vi.fn()}
        canDelete={false}
        canEdit
        onDescriptionHistory={mocks.onHistory}
      />,
    )

    act(() => button(container, 'More task actions').click())
    act(() => button(container, 'Description history').click())

    expect(mocks.onHistory).toHaveBeenCalledOnce()
  })

  it('maps the task to TASK_DESCRIPTION history', () => {
    render(
      <TaskDescriptionVersionHistory
        taskId="task-1"
        title="Ship history"
        onClose={vi.fn()}
        onRestored={vi.fn()}
      />,
    )

    expect(mocks.historyProps).toHaveBeenCalledWith(
      expect.objectContaining({
        currentTitle: 'Ship history',
        subject: { kind: 'TASK_DESCRIPTION', id: 'task-1' },
      }),
    )
  })

  it('hides description history from read-only users', () => {
    const content = render(
      <TaskDetailContent
        task={task}
        onFieldChange={vi.fn()}
        canEdit={false}
        focusedEditor="description"
        onDescriptionHistory={mocks.onHistory}
      />,
    )
    const more = render(
      <TaskDetailMoreMenu
        onCopy={vi.fn()}
        onDelete={vi.fn()}
        canDelete={false}
        canEdit={false}
        onDescriptionHistory={mocks.onHistory}
      />,
    )

    expect(findButton(content, 'View description history')).toBeUndefined()
    act(() => button(more, 'More task actions').click())
    expect(findButton(more, 'Description history')).toBeUndefined()
  })
})

function render(node: React.ReactNode) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)
  act(() => root.render(node))
  return container
}

function findButton(container: HTMLElement, label: string) {
  return [...container.querySelectorAll('button')].find(
    (candidate) =>
      candidate.textContent?.trim() === label || candidate.getAttribute('aria-label') === label,
  ) as HTMLButtonElement | undefined
}

function button(container: HTMLElement, label: string) {
  const match = findButton(container, label)
  if (!match) throw new Error(`Missing ${label} button`)
  return match
}

const task = {
  id: 'task-1',
  title: 'Ship history',
  description: '<p>Description body</p>',
  type: 'TASK',
  releaseNotes: '',
  checklistItems: [],
  attachments: [],
} as unknown as TaskInfo
