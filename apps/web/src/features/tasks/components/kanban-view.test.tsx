// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { KanbanView } from './kanban-view'
import { KANBAN_COLUMNS } from '@/shared/lib/constants'
import type { KanbanBoardProps } from '@/shared/components/kanban-board'
import type { TaskInfo } from '../types'

vi.mock('@/shared/lib/api', () => ({
  api: { get: vi.fn().mockResolvedValue({ data: { data: [] } }) },
}))
vi.mock('./inline-kanban-task-card', () => ({ InlineKanbanTaskCard: () => null }))
vi.mock('@/shared/components/kanban-board', () => ({
  KanbanBoard: ({ columns, renderColumnHeader, renderAfterItems }: KanbanBoardProps<TaskInfo>) => (
    <div>
      {columns.map((column) => (
        <section key={column.id} data-column={column.id}>
          {renderColumnHeader(column, [])}
          {renderAfterItems?.(column, [])}
        </section>
      ))}
    </div>
  ),
}))

let root: Root
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
afterEach(() => {
  act(() => root.unmount())
  document.body.replaceChildren()
})

describe('KanbanView task creation', () => {
  it.each([false, true])(
    'passes each column status from both Add Task controls (paginated: %s)',
    async (paginated) => {
      const onAddTask = vi.fn()
      const container = document.createElement('div')
      document.body.append(container)
      root = createRoot(container)
      const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
      await act(async () => {
        root.render(
          <QueryClientProvider client={client}>
            <KanbanView
              tasks={[]}
              onEdit={vi.fn()}
              onAddTask={onAddTask}
              columnPagination={
                paginated
                  ? Object.fromEntries(
                      KANBAN_COLUMNS.map((col) => [col.id, { total: 31, hasMore: true }]),
                    )
                  : undefined
              }
            />
          </QueryClientProvider>,
        )
      })
      const columns = container.querySelectorAll('[data-column]')
      expect(columns).toHaveLength(4)
      KANBAN_COLUMNS.forEach((column, index) => {
        const buttons = [...columns[index].querySelectorAll('button')].filter(
          (button) => button.title === 'Add task' || button.textContent?.includes('Add Task'),
        )
        expect(buttons).toHaveLength(2)
        buttons.forEach((button) => {
          onAddTask.mockClear()
          act(() => button.click())
          expect(onAddTask).toHaveBeenCalledWith(column.id)
        })
      })
    },
  )
})
