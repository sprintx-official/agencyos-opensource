import { describe, expect, it } from 'vitest'
import { shouldExitHeadingOnEnter, shouldSubmitOnEnter } from './chat-editor-keyboard'

const enter = (overrides: Partial<KeyboardEvent> = {}) =>
  ({
    key: 'Enter',
    shiftKey: false,
    metaKey: false,
    ctrlKey: false,
    altKey: false,
    ...overrides,
  }) as KeyboardEvent

describe('rich chat editor keyboard policy', () => {
  it('submits Enter from an ordinary paragraph', () => {
    expect(shouldSubmitOnEnter(enter(), [])).toBe(true)
  })

  it('keeps modified Enter combinations in the editor', () => {
    expect(shouldSubmitOnEnter(enter({ shiftKey: true }), [])).toBe(false)
    expect(shouldSubmitOnEnter(enter({ metaKey: true }), [])).toBe(false)
    expect(shouldSubmitOnEnter(enter({ ctrlKey: true }), [])).toBe(false)
    expect(shouldSubmitOnEnter(enter({ altKey: true }), [])).toBe(false)
  })

  it.each(['listItem', 'blockquote', 'codeBlock', 'heading'])(
    'lets TipTap handle Enter inside %s',
    (block) => {
      expect(shouldSubmitOnEnter(enter(), [block])).toBe(false)
    },
  )

  it('turns Shift+Enter in a heading into a new paragraph', () => {
    expect(shouldExitHeadingOnEnter(enter({ shiftKey: true }), ['heading'])).toBe(true)
    expect(shouldExitHeadingOnEnter(enter({ shiftKey: true }), ['listItem'])).toBe(false)
  })
})
