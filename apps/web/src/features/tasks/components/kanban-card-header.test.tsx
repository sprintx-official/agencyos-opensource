// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { KanbanCardHeader } from './kanban-card-header'
import type { TaskInfo } from '../types'

let root: Root
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
afterEach(() => {
  act(() => root.unmount())
  document.body.replaceChildren()
})
function renderHeader() {
  const onSave = vi.fn().mockResolvedValue(undefined)
  const onOpen = vi.fn()
  const onMore = vi.fn()
  const container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
  act(() =>
    root.render(
      <KanbanCardHeader
        task={{ title: 'Original', status: 'TODO' } as TaskInfo}
        canEdit
        expanded={false}
        onExpand={vi.fn()}
        onOpen={onOpen}
        onSave={onSave}
        onMore={onMore}
      />,
    ),
  )
  const button = (label: string) =>
    container.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!
  return { container, button, onSave, onOpen, onMore }
}

describe('KanbanCardHeader', () => {
  it('completes from the toolbar without opening the task', async () => {
    const { button, onSave, onOpen } = renderHeader()
    await act(async () => button('Mark complete').click())
    expect(onSave).toHaveBeenCalledWith({ status: 'DONE' })
    expect(onOpen).not.toHaveBeenCalled()
  })
  it('cancels inline rename without saving', async () => {
    const { container, button, onSave, onOpen } = renderHeader()
    await act(async () => button('Rename').click())
    const input = container.querySelector('input')!
    await act(async () =>
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })),
    )
    expect(button('Open task: Original').textContent).toBe('Original')
    expect(onSave).not.toHaveBeenCalled()
    expect(onOpen).not.toHaveBeenCalled()
  })
  it('saves a trimmed inline title on Enter', async () => {
    const { container, button, onSave } = renderHeader()
    await act(async () => button('Rename').click())
    const input = container.querySelector('input')!
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(
        input,
        '  New title  ',
      )
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
    await act(async () =>
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })),
    )
    expect(onSave).toHaveBeenCalledWith({ title: 'New title' })
  })
  it('opens the context menu from the toolbar without opening details', async () => {
    const { button, onMore, onOpen } = renderHeader()
    await act(async () => button('More actions').click())
    expect(onMore).toHaveBeenCalledOnce()
    expect(onOpen).not.toHaveBeenCalled()
  })
})
