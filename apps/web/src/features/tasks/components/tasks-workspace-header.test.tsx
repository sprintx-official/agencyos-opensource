// @vitest-environment jsdom

import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it } from 'vitest'
import { TasksWorkspaceHeader } from './tasks-workspace-header'

const roots: ReturnType<typeof createRoot>[] = []

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
})

describe('TasksWorkspaceHeader', () => {
  it('keeps filters before search in the same responsive toolbar', () => {
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    roots.push(root)

    act(() => {
      root.render(
        <TasksWorkspaceHeader
          embedded
          readOnly={false}
          search=""
          view="kanban"
          filters={<button type="button">Task filters</button>}
          onSearchChange={() => {}}
          onClearSearch={() => {}}
          onViewChange={() => {}}
          onCreateTask={() => {}}
        />,
      )
    })

    const toolbar = container.querySelector('[role="toolbar"]')
    const filters = [...container.querySelectorAll('button')].find(
      (button) => button.textContent === 'Task filters',
    )
    const search = container.querySelector('input[placeholder="Search tasks..."]')

    expect(toolbar).not.toBeNull()
    expect(toolbar?.contains(filters ?? null)).toBe(true)
    expect(toolbar?.contains(search)).toBe(true)
    expect(filters?.compareDocumentPosition(search ?? null)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
  })
})
