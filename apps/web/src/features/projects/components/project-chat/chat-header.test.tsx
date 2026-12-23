// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'

const apiMock = vi.hoisted(() => ({ get: vi.fn() }))
vi.mock('@/shared/lib/api', () => ({ api: apiMock }))
vi.mock('@/features/calls', () => ({ HuddleStartButton: () => null }))
vi.mock('@/shared/components/user-avatar', () => ({
  UserAvatar: ({ name }: { name: string }) => <span>{name}</span>,
}))

import { ChatHeader } from './chat-header'

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const roots: Root[] = []
const baseProps = {
  connectionStatus: 'connected' as const,
  onlineCount: 1,
  showPinned: false,
  chatActive: true,
  pinnedCount: 0,
  showSearch: false,
  onTogglePinned: vi.fn(),
  onToggleSearch: vi.fn(),
}

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
  vi.clearAllMocks()
})

describe('ChatHeader attendance status', () => {
  it('shows DM presence and attendance status together', async () => {
    apiMock.get.mockResolvedValue({ data: { data: { status: 'ON_LEAVE' } } })
    const { container } = renderHeader(
      <ChatHeader
        {...baseProps}
        dmTitle="Maya Avery"
        dmOther={{ id: 'user-123', firstName: 'Maya', lastName: 'Avery' }}
        dmOtherOnline
      />,
    )

    await act(async () => {
      await vi.waitFor(() => expect(container.textContent).toContain('On leave'))
    })
    expect(container.textContent).toContain('Online')
  })

  it('keeps the DM attendance status visible below the desktop breakpoint', async () => {
    apiMock.get.mockResolvedValue({ data: { data: { status: 'ON_LEAVE' } } })
    const { container } = renderHeader(
      <ChatHeader
        {...baseProps}
        dmTitle="Maya Avery"
        dmOther={{ id: 'user-123', firstName: 'Maya', lastName: 'Avery' }}
      />,
    )

    await act(async () => {
      await vi.waitFor(() => expect(container.textContent).toContain('On leave'))
    })
    const mobileBadge = [...container.querySelectorAll('span')].find(
      (element) =>
        element.textContent === 'On leave' &&
        element.parentElement?.classList.contains('lg:hidden'),
    )
    expect(mobileBadge).toBeDefined()
  })

  it('does not request an attendance status for a non-DM header', async () => {
    renderHeader(<ChatHeader {...baseProps} channelTitle="general" />)
    await act(async () => {})

    expect(apiMock.get).not.toHaveBeenCalled()
  })
})

describe('ChatHeader channel settings', () => {
  it('opens channel settings from desktop and compact actions', () => {
    const onOpen = vi.fn()
    const { container } = renderHeader(
      <ChatHeader {...baseProps} channelTitle="general" settingsAction={{ onOpen }} />,
    )

    const desktopButton = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Channel settings"]',
    )
    act(() => desktopButton?.click())
    expect(onOpen).toHaveBeenCalledTimes(1)

    const actionsButton = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Chat actions"]',
    )
    act(() => actionsButton?.click())
    const mobileButton = [
      ...container.querySelectorAll<HTMLButtonElement>('[role="menuitem"]'),
    ].find((button) => button.textContent?.trim() === 'Channel settings')
    act(() => mobileButton?.click())
    expect(onOpen).toHaveBeenCalledTimes(2)
  })

  it('does not show channel settings when the action is omitted for a DM', () => {
    const { container } = renderHeader(
      <ChatHeader
        {...baseProps}
        dmTitle="Maya Avery"
        dmOther={{ id: 'user-123', firstName: 'Maya', lastName: 'Avery' }}
      />,
    )

    expect(container.querySelector('button[aria-label="Channel settings"]')).toBeNull()
  })
})

describe('ChatHeader photo', () => {
  it('shows the channel photo from the conversation settings', async () => {
    apiMock.get.mockResolvedValue({
      data: {
        data: {
          recordHuddlesByDefault: false,
          canManage: false,
          photo: {
            kind: 'channel',
            targetId: 'c1',
            avatarUrl: 'https://signed/team.png',
            canChange: true,
          },
        },
      },
    })
    const { container } = renderHeader(
      <ChatHeader {...baseProps} channelTitle="general" conversationId="c1" />,
    )

    await act(async () => {
      await vi.waitFor(() => expect(container.querySelector('img')).not.toBeNull())
    })
    expect(container.querySelector('img')?.getAttribute('src')).toBe('https://signed/team.png')
    expect(apiMock.get).toHaveBeenCalledWith('/conversation-settings/c1')
  })

  it('keeps working when the API does not send a photo yet', async () => {
    apiMock.get.mockResolvedValue({
      data: { data: { recordHuddlesByDefault: false, canManage: false } },
    })
    const { container } = renderHeader(
      <ChatHeader {...baseProps} channelTitle="general" conversationId="c1" />,
    )

    await act(async () => {
      await vi.waitFor(() => expect(apiMock.get).toHaveBeenCalledWith('/conversation-settings/c1'))
      await apiMock.get.mock.results[0]!.value
      await new Promise((resolve) => setTimeout(resolve, 0))
    })
    expect(container.textContent).toContain('general')
    expect(container.querySelector('img')).toBeNull()
  })

  it('does not look up a photo for a DM', async () => {
    apiMock.get.mockResolvedValue({ data: { data: { status: null } } })
    renderHeader(
      <ChatHeader
        {...baseProps}
        conversationId="dm-1"
        dmTitle="Maya Avery"
        dmOther={{ id: 'user-123', firstName: 'Maya', lastName: 'Avery' }}
      />,
    )
    await act(async () => {})

    expect(apiMock.get).not.toHaveBeenCalledWith('/conversation-settings/dm-1')
  })
})

function renderHeader(node: React.ReactNode) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  act(() => root.render(<QueryClientProvider client={client}>{node}</QueryClientProvider>))
  return { container }
}
