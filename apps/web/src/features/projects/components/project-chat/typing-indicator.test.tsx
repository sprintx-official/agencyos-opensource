import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ typingUsers: {} as Record<string, boolean> }))

vi.mock('@/shared/lib/chat-store', () => ({
  useChatStore: (selector: (state: { typingUsers: Record<string, boolean> }) => unknown) =>
    selector({ typingUsers: mocks.typingUsers }),
}))

vi.mock('zustand/react/shallow', () => ({ useShallow: <T,>(selector: T) => selector }))

import { TypingIndicator } from './typing-indicator'

describe('TypingIndicator', () => {
  it('does not reserve space when nobody is typing', () => {
    mocks.typingUsers = {}

    const html = renderToStaticMarkup(<TypingIndicator members={[]} />)

    expect(html).toBe('')
  })
})
