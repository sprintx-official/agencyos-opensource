// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { KanbanCardContext } from './kanban-card-context'
import type { TaskInfo } from '../types'

const renderDescription = vi.hoisted(() => vi.fn())
vi.mock('@/features/docs/editor', () => ({
  DocumentRichEditor: (props: { content: string; editable: boolean }) => {
    renderDescription(props)
    return <p>{props.content}</p>
  },
}))
let root: Root
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
afterEach(() => {
  act(() => root.unmount())
  document.body.replaceChildren()
  vi.clearAllMocks()
  vi.useRealTimers()
})
function renderContext(description: string | null = '<h2>Main Screen</h2><p>Description</p>') {
  const onOpen = vi.fn()
  const container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
  act(() => root.render(<KanbanCardContext task={{ description } as TaskInfo} onOpen={onOpen} />))
  return { container, onOpen }
}
describe('KanbanCardContext', () => {
  it('previews formatted description read-only without opening task details', async () => {
    const { container, onOpen } = renderContext()
    const trigger = container.querySelector<HTMLButtonElement>('[aria-label="Show description"]')!
    await act(async () => trigger.click())
    expect(document.querySelector('[aria-label="Task description"]')).not.toBeNull()
    expect(renderDescription).toHaveBeenCalledWith(
      expect.objectContaining({
        content: '<h2>Main Screen</h2><p>Description</p>',
        editable: false,
      }),
    )
    expect(onOpen).not.toHaveBeenCalled()
    await act(async () =>
      document.activeElement?.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
      ),
    )
    expect(document.querySelector('[aria-label="Task description"]')).toBeNull()
    expect(document.activeElement).toBe(trigger)
  })
  it('shows a preview only after three seconds of hover without stealing focus', async () => {
    vi.useFakeTimers()
    const { container, onOpen } = renderContext()
    const trigger = container.querySelector('button')!
    await act(async () => trigger.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })))
    await act(async () => vi.advanceTimersByTime(2999))
    expect(document.querySelector('[aria-label="Task description"]')).toBeNull()
    await act(async () => vi.advanceTimersByTime(1))
    expect(document.querySelector('[aria-label="Task description"]')).not.toBeNull()
    expect(document.activeElement).toBe(document.body)
    expect(onOpen).not.toHaveBeenCalled()
  })
  it('cancels the delayed preview when the pointer leaves early', async () => {
    vi.useFakeTimers()
    const { container } = renderContext()
    const trigger = container.querySelector('button')!
    await act(async () => trigger.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })))
    await act(async () => vi.advanceTimersByTime(2000))
    await act(async () => trigger.dispatchEvent(new MouseEvent('mouseout', { bubbles: true })))
    await act(async () => vi.advanceTimersByTime(3000))
    expect(document.querySelector('[aria-label="Task description"]')).toBeNull()
  })
  it('omits the description control when no description exists', () => {
    const { container } = renderContext(null)
    expect(container.querySelector('[aria-label="Show description"]')).toBeNull()
  })
})
