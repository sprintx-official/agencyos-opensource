// @vitest-environment jsdom

import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/features/tasks/components/tasks-workspace', () => ({
  TasksWorkspace: () => <div>Task workspace</div>,
}))

import { ProjectTasksTab } from './project-tasks-tab'

const roots: ReturnType<typeof createRoot>[] = []

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  vi.restoreAllMocks()
  document.body.replaceChildren()
})

describe('ProjectTasksTab', () => {
  it('bounds the workspace to the viewport below the project tabs', () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      top: 200,
      bottom: 200,
      left: 0,
      right: 0,
      width: 0,
      height: 0,
      x: 0,
      y: 200,
      toJSON: () => ({}),
    })
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 900 })
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1200 })

    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    roots.push(root)

    act(() => root.render(<ProjectTasksTab projectId="project-1" />))

    expect((container.firstElementChild as HTMLElement).style.height).toBe('664px')
  })
})
