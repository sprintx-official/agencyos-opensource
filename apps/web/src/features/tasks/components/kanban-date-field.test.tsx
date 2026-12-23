// @vitest-environment jsdom
import { act, useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DateField } from './kanban-card-primitives'
import type { Editor, TaskPatch } from './kanban-card-fields'
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
const roots: Root[] = []
afterEach(() => {
  roots.splice(0).forEach((root) => act(() => root.unmount()))
  document.body.replaceChildren()
})
function renderCard({ onSave }: { onSave: (id: string, data: TaskPatch) => Promise<unknown> }) {
  function Harness() {
    const [editor, setEditor] = useState<Editor>(null)
    return (
      <>
        {(['startDate', 'dueDate'] as const).map((field) => (
          <DateField
            key={field}
            label={field === 'startDate' ? 'Start' : 'Due'}
            value={null}
            editor={field}
            activeEditor={editor}
            canEdit
            onOpen={setEditor}
            onClose={() => setEditor(null)}
            onSave={(data) => onSave('task-1', data)}
          />
        ))}
      </>
    )
  }
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  roots.push(root)
  act(() => root.render(<Harness />))
  return { container }
}
function field(container: HTMLElement, name: string) {
  return container.querySelector<HTMLElement>(`[data-kanban-field="${name}"]`)!
}
describe('direct Kanban date picker', () => {
  it('opens Start directly and closes on Escape without saving', async () => {
    const onSave = vi.fn()
    const { container } = renderCard({ onSave })
    await act(async () => field(container, 'startDate').click())
    expect(document.querySelector('[data-date-time-picker-panel]')).not.toBeNull()
    expect(document.querySelector('input[type="date"]')).toBeNull()
    await act(async () => {
      document
        .querySelector('input[aria-label="Date"]')!
        .dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    })
    expect(document.querySelector('[data-date-time-picker-panel]')).toBeNull()
    expect(onSave).not.toHaveBeenCalled()
    expect(document.activeElement).toBe(field(container, 'startDate'))
  })

  it('keeps the direct picker open after a rejected date save and allows retry', async () => {
    const onSave = vi.fn().mockRejectedValueOnce(new Error('Offline')).mockResolvedValue(undefined)
    const { container } = renderCard({ onSave })
    await act(async () => field(container, 'dueDate').click())
    const input = document.querySelector<HTMLInputElement>('input[aria-label="Date"]')!
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(
        input,
        '2026-10-06',
      )
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
    await act(async () =>
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })),
    )
    expect(document.querySelector('[role="alert"]')?.textContent).toContain('Could not save')
    expect(document.querySelector('[data-date-time-picker-panel]')).not.toBeNull()
    await act(async () =>
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })),
    )
    expect(onSave).toHaveBeenCalledTimes(2)
    expect(onSave).toHaveBeenLastCalledWith('task-1', { dueDate: '2026-10-06' })
    expect(document.querySelector('[data-date-time-picker-panel]')).toBeNull()
  })
})
