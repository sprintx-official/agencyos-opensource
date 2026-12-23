// @vitest-environment jsdom
import { act } from 'react'
import { createPortal } from 'react-dom'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { Modal } from './modal'
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let root: Root
let host: HTMLDivElement

beforeEach(() => {
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  const rect = {
    x: 0,
    y: 0,
    top: 0,
    left: 0,
    bottom: 30,
    right: 100,
    width: 100,
    height: 30,
    toJSON: () => ({}),
  }
  vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue({
    0: rect,
    length: 1,
    item: () => rect,
    [Symbol.iterator]: function* () {
      yield rect
    },
  })
})

afterEach(() => {
  act(() => root.unmount())
  document.body.replaceChildren()
  vi.restoreAllMocks()
})

it.each([false, true])(
  'keeps independent call controls usable (arrives later: %s)',
  async (later) => {
    const close = vi.fn()
    function View({ call }: { call: boolean }) {
      return (
        <>
          <Modal open onClose={close} ariaLabel="Attendance">
            <button>Save attendance</button>
          </Modal>
          {call &&
            createPortal(
              <button data-modal-independent style={{ position: 'fixed', zIndex: 9999 }}>
                Join call
              </button>,
              document.body,
            )}
        </>
      )
    }
    await act(async () => root.render(<View call={!later} />))
    if (later) await act(async () => root.render(<View call />))

    const call = document.querySelector<HTMLButtonElement>('[data-modal-independent]')!
    expect(host.hasAttribute('inert')).toBe(true)
    expect(call.closest('[inert], [aria-hidden="true"]')).toBeNull()
    expect(call.style.zIndex).toBe('9999')
    call.focus()
    expect(document.activeElement).toBe(call)

    act(() =>
      call.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 'Escape',
          bubbles: true,
          cancelable: true,
        }),
      ),
    )
    expect(close).not.toHaveBeenCalled()

    const save = document.querySelector<HTMLButtonElement>('[role="dialog"] button')!
    save.focus()
    act(() =>
      save.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 'Tab',
          shiftKey: true,
          bubbles: true,
          cancelable: true,
        }),
      ),
    )
    expect(document.activeElement).toBe(call)
    act(() =>
      call.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 'Tab',
          bubbles: true,
          cancelable: true,
        }),
      ),
    )
    expect(document.activeElement).toBe(save)

    act(() => root.render(null))
    expect(host.hasAttribute('inert')).toBe(false)
  },
)
