// @vitest-environment jsdom

import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useChatStore, type ChatMessage } from '@/shared/lib/chat-store'
import { useChatJumpToDate, type JumpTarget } from './use-chat-jump-to-date'
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

function message(id: string, sentAt: string): ChatMessage {
  return {
    id,
    conversationId: 'c1',
    senderId: 'u1',
    content: id,
    sentAt,
    reactions: [],
  } as ChatMessage
}

const older = [message('sep-1', '2026-09-01T09:00:00'), message('sep-3', '2026-09-03T09:00:00')]
const recent = [message('oct-1', '2026-10-01T09:00:00'), message('oct-5', '2026-10-05T09:00:00')]

let jump: (target: JumpTarget) => Promise<void>
const scrollToMessage = vi.fn()
const loadOlderMessages = vi.fn(async () => {
  useChatStore.getState().prependMessages(older)
})

function Harness() {
  jump = useChatJumpToDate(loadOlderMessages, scrollToMessage)
  return null
}

beforeEach(() => {
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
    cb(0)
    return 0
  })
  useChatStore.getState().setMessages(recent)
  scrollToMessage.mockClear()
  loadOlderMessages.mockClear()
  act(() => createRoot(document.createElement('div')).render(createElement(Harness)))
})

afterEach(() => vi.unstubAllGlobals())

describe('useChatJumpToDate', () => {
  it('scrolls to the first loaded message on the chosen day without fetching', async () => {
    await act(() => jump({ date: '2026-10-02' }))

    expect(loadOlderMessages).not.toHaveBeenCalled()
    expect(scrollToMessage).toHaveBeenCalledWith('oct-5')
  })

  it('loads older pages until the chosen day is reached', async () => {
    await act(() => jump({ date: '2026-09-02' }))

    expect(loadOlderMessages).toHaveBeenCalledTimes(1)
    expect(scrollToMessage).toHaveBeenCalledWith('sep-3')
  })

  it('stops when history runs out before the chosen day', async () => {
    await act(() => jump({ date: '2026-08-01' }))

    expect(loadOlderMessages).toHaveBeenCalledTimes(2)
    expect(scrollToMessage).toHaveBeenCalledWith('sep-1')
  })

  it('loads all history and lands on the first message', async () => {
    await act(() => jump('first'))

    expect(loadOlderMessages).toHaveBeenCalledTimes(2)
    expect(scrollToMessage).toHaveBeenCalledWith('sep-1')
  })
})
