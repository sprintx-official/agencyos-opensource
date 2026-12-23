// @vitest-environment jsdom

import { afterEach, describe, expect, it } from 'vitest'
import { shouldUseNativeMessageContextMenu } from './message-context-menu-behavior'

afterEach(() => {
  window.getSelection()?.removeAllRanges()
  document.body.replaceChildren()
})

describe('shouldUseNativeMessageContextMenu', () => {
  it('uses the browser menu for links', () => {
    const root = document.createElement('div')
    root.innerHTML = '<p>Open <a href="https://example.com">example</a></p>'

    expect(shouldUseNativeMessageContextMenu(root.querySelector('a'), root, null)).toBe(true)
  })

  it('uses the browser menu when text in the message is selected', () => {
    const root = document.createElement('div')
    root.textContent = 'copy this password'
    document.body.append(root)
    const range = document.createRange()
    range.selectNodeContents(root)
    const selection = window.getSelection()!
    selection.addRange(range)

    expect(shouldUseNativeMessageContextMenu(root, root, selection)).toBe(true)
  })

  it('keeps the AgencyOS menu for a selection outside the message', () => {
    const root = document.createElement('div')
    const outside = document.createElement('div')
    root.textContent = 'message'
    outside.textContent = 'outside selection'
    document.body.append(root, outside)
    const range = document.createRange()
    range.selectNodeContents(outside)
    const selection = window.getSelection()!
    selection.addRange(range)

    expect(shouldUseNativeMessageContextMenu(root, root, selection)).toBe(false)
  })

  it('keeps the AgencyOS menu for ordinary message targets', () => {
    const root = document.createElement('div')

    expect(shouldUseNativeMessageContextMenu(root, root, window.getSelection())).toBe(false)
  })
})
