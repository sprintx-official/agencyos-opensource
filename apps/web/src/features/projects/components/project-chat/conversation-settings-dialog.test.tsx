// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ConversationSettingsDialog } from './conversation-settings-dialog'

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  patch: vi.fn(),
  error: vi.fn(),
}))

vi.mock('@/shared/lib/api', () => ({
  api: { get: mocks.get, patch: mocks.patch },
}))

vi.mock('sonner', () => ({
  toast: { error: mocks.error },
}))

vi.mock('@/shared/components/user-avatar', () => ({
  UserAvatar: ({ name }: { name: string }) => <span>{name}</span>,
}))

const PHOTO = { kind: 'channel', targetId: 'conversation-1', avatarUrl: null, canChange: true }

const roots: Root[] = []
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
  vi.clearAllMocks()
})

async function renderDialog(canManage: boolean, photo: typeof PHOTO | null = PHOTO) {
  mocks.get.mockResolvedValue({
    data: { data: { recordHuddlesByDefault: false, canManage, photo: photo ?? undefined } },
  })
  mocks.patch.mockResolvedValue({
    data: { data: { recordHuddlesByDefault: true, canManage: true, photo: PHOTO } },
  })
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })

  act(() => {
    root.render(
      <QueryClientProvider client={client}>
        <ConversationSettingsDialog
          open
          conversationId="conversation-1"
          members={[
            {
              user: { id: 'user-1', firstName: 'Adler', lastName: 'Kerr' },
              isOnline: true,
            },
          ]}
          onManageMembers={vi.fn()}
          onClose={vi.fn()}
        />
      </QueryClientProvider>,
    )
  })
  await act(async () => {
    await vi.waitFor(() => {
      expect(document.body.textContent).toContain('Record every huddle automatically')
    })
  })
  return { client }
}

describe('ConversationSettingsDialog', () => {
  it('shows members and a read-only recording default to ordinary members', async () => {
    await renderDialog(false)

    expect(document.body.textContent).toContain('Adler Kerr')
    expect(document.body.textContent).toContain('Only member managers can change this setting')
    expect(document.body.querySelector<HTMLInputElement>('[role="switch"]')?.disabled).toBe(true)
    expect(document.body.textContent).not.toContain('Manage members')
  })

  it('shows the photo controls for the channel', async () => {
    await renderDialog(false)

    expect(document.body.textContent).toContain('Shown in chat lists and the header')
    expect(document.body.textContent).toContain('Change photo')
  })

  it('leaves the photo row out when the API does not send a photo yet', async () => {
    await renderDialog(false, null)

    expect(document.body.textContent).toContain('Adler Kerr')
    expect(document.body.textContent).not.toContain('Change photo')
  })

  it('persists an authorized recording-default change', async () => {
    const { client } = await renderDialog(true)
    const toggle = document.body.querySelector<HTMLInputElement>('[role="switch"]')

    await act(async () => {
      toggle?.click()
      await vi.waitFor(() => expect(mocks.patch).toHaveBeenCalled())
    })

    expect(mocks.patch).toHaveBeenCalledWith('/conversation-settings/conversation-1', {
      recordHuddlesByDefault: true,
    })
    expect(client.getQueryData(['conversation-settings', 'conversation-1'])).toEqual({
      recordHuddlesByDefault: true,
      canManage: true,
      photo: PHOTO,
    })
    expect(document.body.textContent).toContain('Manage members')
  })

  it('reports a failed recording-default change', async () => {
    await renderDialog(true)
    mocks.patch.mockRejectedValue(new Error('network'))
    const toggle = document.body.querySelector<HTMLInputElement>('[role="switch"]')

    await act(async () => {
      toggle?.click()
      await vi.waitFor(() => expect(mocks.error).toHaveBeenCalled())
    })

    expect(mocks.error).toHaveBeenCalledWith('Failed to update channel settings')
  })
})
