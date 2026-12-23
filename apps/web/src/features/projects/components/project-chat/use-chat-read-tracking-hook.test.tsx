// @vitest-environment jsdom

import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ChatMessage } from '@/shared/lib/chat-store'
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

vi.mock('@/shared/lib/auth', () => ({
  useAuthStore: {
    getState: () => ({ user: { id: 'viewer-1' } }),
  },
}))

import { useChatReadTracking } from './use-chat-read-tracking'

const roots: Root[] = []

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
  vi.restoreAllMocks()
})

describe('useChatReadTracking', () => {
  it('marks a visible cross-post while reading older history', async () => {
    vi.spyOn(document, 'hasFocus').mockReturnValue(true)
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' })
    const scrollContainer = document.createElement('div')
    Object.defineProperties(scrollContainer, {
      clientHeight: { configurable: true, value: 100 },
      scrollHeight: { configurable: true, value: 500 },
      scrollTop: { configurable: true, value: 100 },
    })
    scrollContainer.getBoundingClientRect = () => rect(0, 100)
    const messageElement = document.createElement('div')
    messageElement.id = 'msg-reply-1'
    messageElement.getBoundingClientRect = () => rect(20, 60)
    scrollContainer.append(messageElement)
    document.body.append(scrollContainer)
    const markThreadRead = vi.fn().mockResolvedValue(true)
    const onThreadRead = vi.fn()
    const input = {
      messages: [message()],
      isAtBottomRef: { current: false },
      scrollContainerRef: { current: scrollContainer },
      isAtBottom: false,
      isScrollInitialized: true,
      markRead: vi.fn(),
      readSeqOf: () => 0,
      triggerReadCursor: vi.fn(),
      markThreadRead,
      onThreadRead,
    }

    const root = createRoot(document.createElement('div'))
    roots.push(root)
    await act(async () => {
      root.render(createElement(Harness, { input }))
      scrollContainer.dispatchEvent(new Event('scroll'))
      await Promise.resolve()
    })

    expect(markThreadRead).toHaveBeenCalledWith('parent-1', 'reply-1')
    expect(onThreadRead).toHaveBeenCalledOnce()
  })

  it('sends a read for the same unread messages once, not on every scroll event', async () => {
    vi.spyOn(document, 'hasFocus').mockReturnValue(true)
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' })
    const scrollContainer = document.createElement('div')
    Object.defineProperties(scrollContainer, {
      clientHeight: { configurable: true, value: 100 },
      scrollHeight: { configurable: true, value: 100 },
      scrollTop: { configurable: true, value: 0 },
    })
    document.body.append(scrollContainer)
    const markRead = vi.fn()
    const input = {
      messages: [
        { ...message(), id: 'm-1', serverSeq: 7, parentMessageId: null, alsoSendToMain: false },
      ],
      isAtBottomRef: { current: true },
      scrollContainerRef: { current: scrollContainer },
      isAtBottom: true,
      isScrollInitialized: true,
      markRead,
      readSeqOf: () => 0,
      triggerReadCursor: vi.fn(),
      markThreadRead: vi.fn().mockResolvedValue(false),
      onThreadRead: vi.fn(),
    }

    const root = createRoot(document.createElement('div'))
    roots.push(root)
    await act(async () => {
      root.render(createElement(Harness, { input }))
    })
    await act(async () => {
      for (let i = 0; i < 5; i++) scrollContainer.dispatchEvent(new Event('scroll'))
      window.dispatchEvent(new Event('focus'))
      await Promise.resolve()
    })

    expect(markRead).toHaveBeenCalledTimes(1)
    expect(markRead).toHaveBeenCalledWith(['m-1'], 7)
  })
})

function Harness({
  input,
}: {
  input: Parameters<typeof useChatReadTracking>[0] & Record<string, unknown>
}) {
  ;(useChatReadTracking as (value: typeof input) => void)(input)
  return null
}

function message(): ChatMessage {
  return {
    id: 'reply-1',
    conversationId: 'conversation-1',
    senderId: 'user-2',
    content: 'visible reply',
    messageType: 'TEXT',
    sentAt: '2026-08-18T10:00:00.000Z',
    parentMessageId: 'parent-1',
    alsoSendToMain: true,
    sender: null,
    reactions: [],
  }
}

function rect(top: number, bottom: number): DOMRect {
  return {
    top,
    bottom,
    left: 0,
    right: 100,
    width: 100,
    height: bottom - top,
    x: 0,
    y: top,
    toJSON: () => ({}),
  }
}
