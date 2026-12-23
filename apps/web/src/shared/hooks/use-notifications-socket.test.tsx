// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  subscribeToPush: vi.fn(),
  invalidateQueries: vi.fn(),
  disconnect: vi.fn(),
  on: vi.fn(),
  navigate: vi.fn(),
  toast: vi.fn(),
  fireBrowserNotification: vi.fn(),
}))

vi.mock('socket.io-client', () => ({
  io: () => ({
    on: mocks.on,
    disconnect: mocks.disconnect,
  }),
}))
vi.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({ invalidateQueries: mocks.invalidateQueries }),
}))
vi.mock('react-router', () => ({
  useLocation: () => ({ pathname: '/dashboard', search: '', hash: '' }),
  useNavigate: () => mocks.navigate,
}))
vi.mock('sonner', () => ({
  toast: Object.assign(mocks.toast, {
    dismiss: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
  }),
}))
vi.mock('@/shared/lib/auth', () => ({
  useAuthStore: (selector: (state: { accessToken: string; user: { id: string } }) => unknown) =>
    selector({ accessToken: 'access-token', user: { id: 'user-1' } }),
}))
vi.mock('@/shared/lib/notification-permission', () => ({
  getPermission: () => 'granted',
}))
vi.mock('@/shared/lib/push-subscription', () => ({
  subscribeToPush: mocks.subscribeToPush,
}))
vi.mock('@/shared/lib/browser-notification', () => ({
  closeByTag: vi.fn(),
  fire: mocks.fireBrowserNotification,
  NOTIFICATION_CLICK_EVENT: 'agency:notification-click',
}))
vi.mock('@/shared/lib/meeting-notification-refresh', () => ({
  refreshMeetingQueriesFromNotification: vi.fn(),
}))

import { useNotificationsSocket } from './use-notifications-socket'

const roots: Root[] = []

beforeEach(() => {
  vi.clearAllMocks()
  mocks.subscribeToPush.mockResolvedValue(undefined)
})

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
})

describe('useNotificationsSocket', () => {
  it('syncs the web-push subscription for an authenticated user with permission', async () => {
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    roots.push(root)

    await act(async () => {
      root.render(<Harness />)
      await Promise.resolve()
    })

    expect(mocks.subscribeToPush).toHaveBeenCalledOnce()
  })

  it('opens a message reminder at its exact thread reply from the live toast', async () => {
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    roots.push(root)

    await act(async () => {
      root.render(<Harness />)
      await Promise.resolve()
    })

    const handler = mocks.on.mock.calls.find(([event]) => event === 'notification:new')?.[1]
    expect(handler).toBeTypeOf('function')
    act(() =>
      handler({
        type: 'CALENDAR_REMINDER',
        title: 'Reminder',
        body: 'Review this decision',
        conversationId: 'conversation-1',
        messageId: 'message-1',
        parentMessageId: 'parent-1',
      }),
    )

    const options = mocks.toast.mock.calls.at(-1)?.[1] as {
      action: { label: string; onClick: () => void }
    }
    expect(options.action.label).toBe('Open message')
    options.action.onClick()
    expect(mocks.navigate).toHaveBeenCalledWith(
      '/conversations/conversation-1?thread=parent-1&message=message-1',
    )
  })
})

function Harness() {
  useNotificationsSocket()
  return null
}
