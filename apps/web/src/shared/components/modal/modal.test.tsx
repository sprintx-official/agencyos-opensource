// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it } from 'vitest'
import { Modal } from './modal'
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

it('changing the focus scope preserves portal focus and restores the opener on close', () => {
  const host = document.createElement('div')
  const opener = document.createElement('button')
  const portalInput = document.createElement('input')
  document.body.append(host, opener, portalInput)
  opener.focus()
  const root = createRoot(host)
  act(() =>
    root.render(
      <Modal open trapFocus onClose={() => {}}>
        <button>Share</button>
      </Modal>,
    ),
  )
  act(() =>
    root.render(
      <Modal open trapFocus={false} onClose={() => {}}>
        <button>Share</button>
      </Modal>,
    ),
  )
  portalInput.focus()
  act(() =>
    root.render(
      <Modal open trapFocus={false} onClose={() => {}}>
        <button>Share</button>
      </Modal>,
    ),
  )
  expect(document.activeElement).toBe(portalInput)
  act(() =>
    root.render(
      <Modal open={false} trapFocus={false} onClose={() => {}}>
        Closed
      </Modal>,
    ),
  )
  expect(opener.outerHTML).toBe('<button></button>')
  expect(document.activeElement).toBe(opener)
  act(() => root.unmount())
  document.body.replaceChildren()
})
