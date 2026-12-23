// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { AttachmentCard } from './attachment-card'

vi.mock('./popover', () => ({
  Popover: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}))
globalThis.IS_REACT_ACT_ENVIRONMENT = true

it('keeps download independent of the card preview and the message click', () => {
  const container = document.createElement('div')
  const root = createRoot(container)
  const preview = vi.fn(),
    download = vi.fn(),
    message = vi.fn()
  act(() =>
    root.render(
      <div onClick={message}>
        <AttachmentCard title="Brief.docx" onDownload={download} onPreview={preview}>
          <button onClick={preview}>Brief.docx</button>
        </AttachmentCard>
      </div>,
    ),
  )
  act(() => container.querySelector<HTMLButtonElement>('[aria-label="Download file"]')!.click())
  expect(download).toHaveBeenCalledOnce()
  expect(preview).not.toHaveBeenCalled()
  expect(message).not.toHaveBeenCalled()
  act(() => root.unmount())
})

it('offers the same actions on right-click with keyboard navigation and Escape focus return', () => {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  const preview = vi.fn(),
    download = vi.fn()
  act(() =>
    root.render(
      <AttachmentCard title="Brief.docx" onDownload={download} onPreview={preview}>
        <button>Brief.docx</button>
      </AttachmentCard>,
    ),
  )
  const trigger = container.querySelector<HTMLButtonElement>(
    '[aria-label="File actions for Brief.docx"]',
  )!
  trigger.focus()
  act(() =>
    container
      .querySelector('[data-attachment-card]')!
      .dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })),
  )
  const items = container.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')
  expect(items).toHaveLength(2)
  expect(document.activeElement).toBe(items[0])
  act(() =>
    items[0].dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }),
    ),
  )
  expect(document.activeElement).toBe(items[1])
  act(() =>
    items[1].dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
    ),
  )
  expect(container.querySelector('[role="menu"]')).toBeNull()
  expect(document.activeElement).toBe(trigger)
  act(() => root.unmount())
  container.remove()
})
