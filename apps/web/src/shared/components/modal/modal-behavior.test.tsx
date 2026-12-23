// @vitest-environment jsdom
import { act, StrictMode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { Modal, useModalPortal } from './index'
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
let root: Root
let host: HTMLDivElement
let opener: HTMLButtonElement
beforeEach(() => {
  host = document.createElement('div')
  opener = document.createElement('button')
  document.body.append(host, opener)
  opener.focus()
  root = createRoot(host)
  vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue([
    { width: 10, height: 10 },
  ] as unknown as DOMRectList)
})
afterEach(() => {
  act(() => root.unmount())
  document.body.replaceChildren()
  document.body.style.overflow = ''
  vi.restoreAllMocks()
})
function key(key: string, shiftKey = false) {
  act(() =>
    document.activeElement?.dispatchEvent(
      new KeyboardEvent('keydown', { key, shiftKey, bubbles: true, cancelable: true }),
    ),
  )
}
function Portal({ onEscape }: { onEscape?: () => void }) {
  const portal = useModalPortal(onEscape)
  return portal(
    <input
      aria-label="Portal search"
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault()
          event.stopPropagation()
          onEscape?.()
        }
      }}
    />,
    document.body,
  )
}

it('traps focus by default and restores the opener', () => {
  act(() =>
    root.render(
      <Modal open onClose={() => {}}>
        <h2>Edit task</h2>
        <button>First</button>
        <button>Last</button>
      </Modal>,
    ),
  )
  const dialog = document.querySelector<HTMLElement>('[role=dialog]')!
  const buttons = dialog.querySelectorAll('button')
  buttons[1].focus()
  key('Tab')
  expect(document.activeElement).toBe(buttons[0])
  key('Tab', true)
  expect(document.activeElement).toBe(buttons[1])
  act(() => root.render(null))
  expect(document.activeElement).toBe(opener)
})

it('names dialogs from their heading or explicit labelled-by', () => {
  act(() =>
    root.render(
      <Modal open onClose={() => {}} ariaLabelledBy="title" ariaDescribedBy="help">
        <h2 id="title">Edit task</h2>
        <p id="help">Change details</p>
      </Modal>,
    ),
  )
  const dialog = document.querySelector('[role=dialog]')!
  expect(dialog.getAttribute('aria-labelledby')).toBe('title')
  expect(dialog.getAttribute('aria-describedby')).toBe('help')
  act(() =>
    root.render(
      <Modal open onClose={() => {}}>
        <h2>Settings</h2>
      </Modal>,
    ),
  )
  const heading = document.querySelector('h2')!
  expect(dialog.getAttribute('aria-labelledby')).toBe(heading.id)
  expect(heading.id).not.toBe('')
})

it('locks scroll and restores existing background accessibility attributes', () => {
  document.body.style.overflow = 'auto'
  host.setAttribute('aria-hidden', 'false')
  act(() =>
    root.render(
      <Modal open onClose={() => {}}>
        <button>Close</button>
      </Modal>,
    ),
  )
  expect(host.hasAttribute('inert')).toBe(true)
  expect(host.getAttribute('aria-hidden')).toBe('true')
  expect(document.body.style.overflow).toBe('hidden')
  act(() => root.render(null))
  expect(host.hasAttribute('inert')).toBe(false)
  expect(host.getAttribute('aria-hidden')).toBe('false')
  expect(document.body.style.overflow).toBe('auto')
})

it('closes only the top nested modal, restores its parent focus and keeps scroll locked', () => {
  const parentClose = vi.fn()
  const childClose = vi.fn()
  function View({ child = false }) {
    return (
      <Modal open onClose={parentClose} ariaLabel="Parent">
        <button>Open child</button>
        {child && (
          <Modal open onClose={childClose} ariaLabel="Child">
            <button>Child action</button>
          </Modal>
        )}
      </Modal>
    )
  }
  act(() => root.render(<View />))
  const trigger = document.querySelector<HTMLButtonElement>('button:not(body > button)')!
  trigger.focus()
  act(() => root.render(<View child />))
  key('Escape')
  expect(childClose).toHaveBeenCalledTimes(1)
  expect(parentClose).not.toHaveBeenCalled()
  const dialogs = document.querySelectorAll<HTMLElement>('[role=dialog]')
  expect(dialogs[0].hasAttribute('inert')).toBe(true)
  expect(Number(dialogs[1].style.zIndex)).toBeGreaterThan(Number(dialogs[0].style.zIndex))
  act(() => root.render(<View />))
  expect(document.activeElement).toBe(trigger)
  expect(document.body.style.overflow).toBe('hidden')
})

it('keeps owned portals inside the focus scope and lets their Escape handler run first', () => {
  const close = vi.fn(),
    portalClose = vi.fn()
  act(() =>
    root.render(
      <Modal open onClose={close}>
        <button>Share</button>
        <Portal onEscape={portalClose} />
      </Modal>,
    ),
  )
  const input = document.querySelector<HTMLInputElement>('[aria-label="Portal search"]')!
  input.focus()
  expect(document.activeElement).toBe(input)
  expect(input.closest('[inert]')).toBeNull()
  key('Escape')
  expect(portalClose).toHaveBeenCalledTimes(1)
  expect(close).not.toHaveBeenCalled()
  key('Tab')
  expect(document.activeElement?.textContent).toBe('Share')
})

it('respects dismissal guards and keeps an empty modal focusable', () => {
  const close = vi.fn()
  act(() =>
    root.render(
      <Modal open onClose={close} closeOnEscape={false} closeOnBackdropClick={false}>
        Loading
      </Modal>,
    ),
  )
  const dialog = document.querySelector<HTMLElement>('[role=dialog]')!
  key('Tab')
  expect(document.activeElement).toBe(dialog)
  key('Escape')
  act(() => dialog.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })))
  expect(close).not.toHaveBeenCalled()
})

it('dismisses an owned menu before its modal even when focus is on the trigger', () => {
  const close = vi.fn(),
    portalClose = vi.fn()
  act(() =>
    root.render(
      <Modal open onClose={close}>
        <button>Share</button>
        <Portal onEscape={portalClose} />
      </Modal>,
    ),
  )
  document.querySelector<HTMLButtonElement>('[role=dialog] button')!.focus()
  key('Escape')
  expect(portalClose).toHaveBeenCalledTimes(1)
  expect(close).not.toHaveBeenCalled()
})

it('restores the opener when a form autofocuses its input during mount', () => {
  act(() =>
    root.render(
      <Modal open onClose={() => {}}>
        <input autoFocus />
      </Modal>,
    ),
  )
  act(() => root.render(null))
  expect(document.activeElement).toBe(opener)
})

it('puts a newly opened global dialog above an already nested dialog', () => {
  const nestedClose = vi.fn(),
    globalClose = vi.fn()
  function View({ global = false }) {
    return (
      <>
        <Modal open onClose={() => {}} ariaLabel="Parent">
          <Modal open onClose={nestedClose} ariaLabel="Nested">
            <button>Nested</button>
          </Modal>
        </Modal>
        {global && (
          <Modal open onClose={globalClose} ariaLabel="Search">
            <input />
          </Modal>
        )}
      </>
    )
  }
  act(() => root.render(<View />))
  act(() => root.render(<View global />))
  const search = document.querySelector<HTMLElement>('[aria-label="Search"]')!
  expect(search.hasAttribute('inert')).toBe(false)
  expect(document.activeElement).toBe(search)
  key('Escape')
  expect(globalClose).toHaveBeenCalledOnce()
  expect(nestedClose).not.toHaveBeenCalled()
})

it('forwards layout state attributes to the dialog element', () => {
  act(() =>
    root.render(
      <Modal open onClose={() => {}} data-mobile-view="preview">
        History
      </Modal>,
    ),
  )
  expect(document.querySelector('[role=dialog]')?.getAttribute('data-mobile-view')).toBe('preview')
})

it('hides native popovers belonging to the lower dialog', () => {
  const hide = vi.fn()
  function View({ search = false }) {
    return (
      <>
        <Modal open onClose={() => {}} ariaLabel="Parent">
          <div popover="auto" data-modal-popover-open="true">
            Options
          </div>
        </Modal>
        {search && (
          <Modal open onClose={() => {}}>
            Search
          </Modal>
        )}
      </>
    )
  }
  act(() => root.render(<View />))
  const popover = document.querySelector<HTMLElement>('[popover]')!
  popover.hidePopover = hide
  act(() => root.render(<View search />))
  expect(hide).toHaveBeenCalled()
})

it('allows the next dialog to autofocus before replacing the previous focus scope', () => {
  function View({ search = false }) {
    return (
      <>
        <Modal open onClose={() => {}} ariaLabel="Form">
          <input aria-label="Old input" />
        </Modal>
        {search && (
          <Modal open onClose={() => {}} ariaLabel="Search">
            <input autoFocus aria-label="New input" />
          </Modal>
        )}
      </>
    )
  }
  act(() => root.render(<View />))
  act(() => root.render(<View search />))
  expect(document.activeElement).toBe(document.querySelector('[aria-label="New input"]'))
})

it('returns focus to the active dialog when its original menu opener is hidden', () => {
  function View({ search = false }) {
    return (
      <>
        <Modal open onClose={() => {}} ariaLabel="Parent">
          <button>Menu trigger</button>
          <div popover="auto" data-modal-popover-open={undefined}>
            <button>Menu option</button>
          </div>
        </Modal>
        {search && (
          <Modal open onClose={() => {}} ariaLabel="Search">
            Search
          </Modal>
        )}
      </>
    )
  }
  act(() => root.render(<View />))
  document.querySelector<HTMLButtonElement>('[popover] button')!.focus()
  act(() => root.render(<View search />))
  act(() => root.render(<View />))
  expect(document.activeElement).not.toBe(document.querySelector('[popover] button'))
  expect(document.activeElement?.closest('[aria-label="Parent"]')).not.toBeNull()
})

it('preserves autofocus through Strict Mode effect replay', () => {
  act(() =>
    root.render(
      <StrictMode>
        <Modal open onClose={() => {}}>
          <input autoFocus aria-label="Task name" />
        </Modal>
      </StrictMode>,
    ),
  )
  expect(document.activeElement).toBe(document.querySelector('[aria-label="Task name"]'))
  act(() => root.render(null))
  expect(document.activeElement).toBe(opener)
})
