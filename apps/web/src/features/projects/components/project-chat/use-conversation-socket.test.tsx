// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ChatMessage } from '@/shared/lib/chat-store'
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const mocks = vi.hoisted(() => {
  const handlers = new Map<string, (data: never) => void>()
  const store = {
    activeConversationId: 'conversation-1',
    messages: [],
    threadMessages: {},
    addMessage: vi.fn(),
    updateMessage: vi.fn(),
    deleteMessage: vi.fn(),
    updateReactions: vi.fn(),
    addThreadMessage: vi.fn(),
    incrementConversationUnread: vi.fn(),
    setTyping: vi.fn(),
  }
  const socket = {
    connected: true,
    emit: vi.fn(),
    on: vi.fn((event: string, handler: (data: never) => void) => handlers.set(event, handler)),
    off: vi.fn((event: string) => handlers.delete(event)),
  }
  return {
    handlers,
    invalidateQueries: vi.fn(),
    resyncConversationAfterReconnect: vi.fn().mockResolvedValue(undefined),
    socket,
    store,
  }
})

vi.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({ invalidateQueries: mocks.invalidateQueries }),
}))
vi.mock('@/shared/lib/chat-resync', () => ({
  resyncConversationAfterReconnect: mocks.resyncConversationAfterReconnect,
}))
vi.mock('@/shared/lib/auth', () => {
  const state = { user: { id: 'viewer-1' } }
  return {
    useAuthStore: Object.assign((selector: (value: typeof state) => unknown) => selector(state), {
      getState: () => state,
    }),
  }
})
vi.mock('@/shared/lib/chat-store', () => ({
  useChatStore: Object.assign(() => undefined, {
    getState: () => mocks.store,
    setState: vi.fn(),
  }),
}))
vi.mock('@/shared/lib/chat-socket-singleton', () => ({
  useChatSocket: () => ({ socket: mocks.socket, status: 'connected' }),
}))
vi.mock('@/shared/lib/notification-sound', () => ({ playMessageSound: vi.fn() }))
vi.mock('@/shared/lib/conversation-event-scope', () => ({
  shouldApplyConversationEvent: () => true,
}))
vi.mock('@/features/calls/store/huddle-store', () => ({
  useHuddleStore: {
    getState: () => ({
      active: null,
      liveByConversation: {},
      upsertLive: vi.fn(),
      removeLive: vi.fn(),
      addLiveParticipant: vi.fn(),
      removeLiveParticipant: vi.fn(),
      setRecording: vi.fn(),
      setReadyMeeting: vi.fn(),
    }),
  },
}))
vi.mock('@/features/calls', () => ({ forceDisconnect: vi.fn(), muteLocalMic: vi.fn() }))

import { useConversationSocket } from './use-conversation-socket'

const roots: Root[] = []
let actions: ReturnType<typeof useConversationSocket> | null = null

beforeEach(() => {
  vi.clearAllMocks()
  mocks.handlers.clear()
  mocks.socket.emit.mockImplementation(
    (event: string, _payload: unknown, callback?: (result: { ok: boolean }) => void) => {
      if (event === 'chat:join' || event === 'chat:thread:read') callback?.({ ok: true })
    },
  )
})

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
  actions = null
})

describe('useConversationSocket thread reads', () => {
  it('acknowledges a visible thread reply through the socket', async () => {
    renderHarness()
    const markThreadRead = (
      actions as unknown as {
        markThreadRead?: (parentMessageId: string, throughMessageId: string) => Promise<boolean>
      }
    ).markThreadRead

    expect(markThreadRead).toBeTypeOf('function')
    await expect(markThreadRead?.('parent-1', 'reply-1')).resolves.toBe(true)
    expect(mocks.socket.emit).toHaveBeenCalledWith(
      'chat:thread:read',
      {
        conversationId: 'conversation-1',
        parentMessageId: 'parent-1',
        throughMessageId: 'reply-1',
      },
      expect.any(Function),
    )
  })

  it('refreshes unread summaries for live thread replies and deletions', () => {
    renderHarness()
    const reply = message({ id: 'reply-1', parentMessageId: 'parent-1' })

    act(() =>
      mocks.handlers.get('chat:thread:message')?.({
        parentMessageId: 'parent-1',
        message: reply,
      } as never),
    )
    act(() =>
      mocks.handlers.get('chat:message:deleted')?.({
        conversationId: 'conversation-1',
        messageId: 'reply-1',
        parentMessageId: 'parent-1',
      } as never),
    )

    expect(mocks.invalidateQueries).toHaveBeenCalledTimes(2)
    expect(mocks.invalidateQueries).toHaveBeenCalledWith({
      queryKey: ['unread-threads', 'conversation-1'],
    })
  })
})

describe('useConversationSocket reconnect resync', () => {
  it('does not resync on the initial join', () => {
    renderHarness()

    expect(mocks.resyncConversationAfterReconnect).not.toHaveBeenCalled()
  })

  it('resyncs via the delta feed and refreshes thread unreads when the socket reconnects', () => {
    renderHarness()
    mocks.resyncConversationAfterReconnect.mockClear()
    mocks.invalidateQueries.mockClear()

    act(() => mocks.handlers.get('connect')?.(undefined as never))

    expect(mocks.resyncConversationAfterReconnect).toHaveBeenCalledWith('conversation-1')
    expect(mocks.invalidateQueries).toHaveBeenCalledWith({
      queryKey: ['unread-threads', 'conversation-1'],
    })
  })
})

function renderHarness() {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)
  act(() => root.render(<Harness />))
}

function Harness() {
  actions = useConversationSocket('conversation-1')
  return null
}

function message(overrides: Partial<ChatMessage>): ChatMessage {
  return {
    id: 'message-1',
    conversationId: 'conversation-1',
    senderId: 'user-2',
    content: 'hello',
    messageType: 'TEXT',
    sentAt: '2026-08-18T10:00:00.000Z',
    sender: null,
    reactions: [],
    ...overrides,
  }
}
