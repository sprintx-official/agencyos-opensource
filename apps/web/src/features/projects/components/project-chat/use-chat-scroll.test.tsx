// @vitest-environment jsdom

import { act, createElement, useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ChatMessage } from '@/shared/lib/chat-store'
import { useChatScroll } from './use-chat-scroll'
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const roots: Root[] = []
let resizeCallbacks: Array<() => void> = []

beforeEach(() => {
  resizeCallbacks = []
  vi.stubGlobal('requestAnimationFrame', vi.fn())
  vi.stubGlobal('cancelAnimationFrame', vi.fn())
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: () => void) {
        resizeCallbacks.push(callback)
      }
      observe() {}
      disconnect() {}
    },
  )
})

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('useChatScroll', () => {
  it('returns to the latest message when the chat view is remounted', () => {
    const host = document.createElement('div')
    document.body.append(host)
    const root = createRoot(host)
    roots.push(root)

    act(() => {
      root.render(createElement(ViewSwitchHarness))
    })

    const firstContainer = document.body.querySelector<HTMLElement>(
      '[data-testid="scroll-container"]',
    )!
    Object.defineProperties(firstContainer, {
      clientHeight: { configurable: true, value: 100 },
      scrollHeight: { configurable: true, value: 300 },
      scrollTop: { configurable: true, writable: true, value: 200 },
    })
    act(() => vi.mocked(requestAnimationFrame).mock.calls[0]?.[0]?.(0))

    act(() => {
      document.querySelector<HTMLButtonElement>('[data-testid="switch-view"]')?.click()
    })
    const framesBeforeReturn = vi.mocked(requestAnimationFrame).mock.calls.length
    act(() => {
      document.querySelector<HTMLButtonElement>('[data-testid="switch-view"]')?.click()
    })

    const frame = vi.mocked(requestAnimationFrame).mock.calls.at(-1)?.[0]
    const returnedContainer = document.body.querySelector<HTMLElement>(
      '[data-testid="scroll-container"]',
    )!
    Object.defineProperties(returnedContainer, {
      clientHeight: { configurable: true, value: 100 },
      scrollHeight: { configurable: true, value: 300 },
      scrollTop: { configurable: true, writable: true, value: 0 },
    })

    expect(vi.mocked(requestAnimationFrame).mock.calls.length).toBeGreaterThan(framesBeforeReturn)
    act(() => frame?.(0))

    expect(returnedContainer.scrollTop).toBe(300)
  })

  it('follows a late image when the user remains at the latest message', () => {
    const host = document.createElement('div')
    document.body.append(host)
    const root = createRoot(host)
    roots.push(root)

    act(() => {
      root.render(createElement(Harness))
    })

    const container = document.body.querySelector<HTMLElement>('[data-testid="scroll-container"]')!
    let scrollHeight = 100
    Object.defineProperties(container, {
      clientHeight: { configurable: true, value: 100 },
      scrollHeight: { configurable: true, get: () => scrollHeight },
      scrollTop: { configurable: true, writable: true, value: 0 },
    })

    const frame = vi.mocked(requestAnimationFrame).mock.calls[0]?.[0]
    act(() => frame?.(0))

    scrollHeight = 300
    act(() => {
      document.body.querySelector('img')?.dispatchEvent(new Event('load'))
    })

    expect(container.scrollTop).toBe(300)
  })

  it('stays pinned to the latest message when the composer grows', () => {
    const host = document.createElement('div')
    document.body.append(host)
    const root = createRoot(host)
    roots.push(root)

    act(() => {
      root.render(createElement(Harness))
    })

    const container = document.body.querySelector<HTMLElement>('[data-testid="scroll-container"]')!
    let clientHeight = 100
    Object.defineProperties(container, {
      clientHeight: { configurable: true, get: () => clientHeight },
      scrollHeight: { configurable: true, value: 300 },
      scrollTop: { configurable: true, writable: true, value: 0 },
    })
    act(() => vi.mocked(requestAnimationFrame).mock.calls[0]?.[0]?.(0))
    act(() => resizeCallbacks.forEach((cb) => cb()))

    container.scrollTop = 200
    clientHeight = 60
    act(() => resizeCallbacks.forEach((cb) => cb()))

    expect(container.scrollTop).toBe(300)
  })
})

function Harness() {
  const { messagesEndRef, scrollContainerRef } = useChatScroll({
    conversationId: 'conversation-1',
    messages: [message()],
    messagesUrl: '/conversations/conversation-1/messages',
    isLoading: false,
    hasMore: false,
    setHasMore: () => undefined,
    isChatViewActive: true,
  })

  return (
    <div ref={scrollContainerRef} data-testid="scroll-container">
      <img alt="Late attachment" />
      <div ref={messagesEndRef} />
    </div>
  )
}

function ViewSwitchHarness() {
  const [active, setActive] = useState(true)
  const { messagesEndRef, scrollContainerRef } = useChatScroll({
    conversationId: 'conversation-1',
    messages: [message()],
    messagesUrl: '/conversations/conversation-1/messages',
    isLoading: false,
    hasMore: false,
    setHasMore: () => undefined,
    isChatViewActive: active,
  })

  return (
    <>
      <button data-testid="switch-view" onClick={() => setActive((current) => !current)} />
      {active ? (
        <div ref={scrollContainerRef} data-testid="scroll-container">
          <div style={{ height: 300 }} />
          <div ref={messagesEndRef} />
        </div>
      ) : (
        <div data-testid="other-view" />
      )}
    </>
  )
}

function message(): ChatMessage {
  return {
    id: 'message-1',
    conversationId: 'conversation-1',
    senderId: 'user-1',
    content: 'Image attachment',
    messageType: 'TEXT',
    sentAt: '2026-08-24T10:00:00.000Z',
    sender: null,
    reactions: [],
  }
}
