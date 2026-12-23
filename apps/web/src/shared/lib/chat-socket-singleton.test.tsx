// @vitest-environment jsdom

import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

type Handler = (arg?: unknown) => void

const mocks = vi.hoisted(() => {
  const handlers = new Map<string, Handler>()
  const socket = {
    connected: false,
    connect: vi.fn(),
    disconnect: vi.fn(),
    on: vi.fn((event: string, handler: Handler) => handlers.set(event, handler)),
    io: { on: vi.fn(), engine: { close: vi.fn() } },
  }
  return { handlers, socket, refreshAccessToken: vi.fn() }
})

vi.mock('socket.io-client', () => ({ io: () => mocks.socket }))
vi.mock('./api', () => ({
  SOCKET_URL: 'http://localhost:4000',
  refreshAccessToken: mocks.refreshAccessToken,
}))
vi.mock('./auth', () => ({
  useAuthStore: Object.assign(
    (selector: (state: { accessToken: string }) => unknown) => selector({ accessToken: 'old' }),
    { getState: () => ({ accessToken: 'old' }) },
  ),
}))

const { useChatSocket } = await import('./chat-socket-singleton')

let root: Root

function Subscriber() {
  useChatSocket()
  return null
}

beforeEach(() => {
  mocks.refreshAccessToken.mockReset()
  const host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  act(() => root.render(createElement(Subscriber)))
  mocks.socket.connect.mockClear()
})

afterEach(() => {
  act(() => root.unmount())
  mocks.handlers.get('connect')?.()
})

function rejectHandshake(message: string) {
  mocks.handlers.get('connect_error')?.(new Error(message))
}

describe('chat socket auth recovery', () => {
  it('refreshes the token and reconnects when the handshake is rejected', async () => {
    mocks.refreshAccessToken.mockResolvedValue('new')

    await act(async () => rejectHandshake('Invalid token'))

    expect(mocks.refreshAccessToken).toHaveBeenCalledTimes(1)
    expect(mocks.socket.connect).toHaveBeenCalled()
  })

  it('retries auth only once until a connection succeeds', async () => {
    mocks.refreshAccessToken.mockResolvedValue('new')

    await act(async () => rejectHandshake('Invalid token'))
    await act(async () => rejectHandshake('Invalid token'))
    expect(mocks.refreshAccessToken).toHaveBeenCalledTimes(1)

    act(() => mocks.handlers.get('connect')?.())
    await act(async () => rejectHandshake('Invalid token'))
    expect(mocks.refreshAccessToken).toHaveBeenCalledTimes(2)
  })

  it('drops the socket as soon as the browser goes offline', () => {
    mocks.socket.io.engine.close.mockClear()

    window.dispatchEvent(new Event('offline'))

    expect(mocks.socket.io.engine.close).toHaveBeenCalledTimes(1)
  })

  it('reconnects immediately when the browser comes back online', () => {
    mocks.socket.connected = false
    mocks.socket.disconnect.mockClear()

    window.dispatchEvent(new Event('online'))

    expect(mocks.socket.disconnect).toHaveBeenCalledTimes(1)
    expect(mocks.socket.connect).toHaveBeenCalledTimes(1)
  })

  it('leaves network errors to the built-in reconnection', async () => {
    await act(async () => rejectHandshake('websocket error'))

    expect(mocks.refreshAccessToken).not.toHaveBeenCalled()
  })
})
