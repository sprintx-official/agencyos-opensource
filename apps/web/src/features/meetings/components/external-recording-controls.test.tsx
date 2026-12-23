// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '@/shared/lib/api'
import type { ExternalMeetingRecordingResponse } from '@agencyos/types'
import type { MeetingInfo } from '../types'
import { ExternalRecordingControls } from './external-recording-controls'

vi.mock('@/shared/lib/api', () => ({ api: { get: vi.fn(), post: vi.fn() } }))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const meeting = {
  id: 'meeting',
  platform: 'ZOOM',
  meetingLink: 'https://zoom.us/j/123456789',
} as MeetingInfo
let container: HTMLDivElement
let root: ReturnType<typeof createRoot>
let client: QueryClient
let busy: boolean
let response: ExternalMeetingRecordingResponse

beforeEach(() => {
  vi.clearAllMocks()
  busy = false
  response = { enabled: true, recording: null }
  vi.mocked(api.get).mockImplementation(
    async (url) =>
      ({
        data: {
          data:
            url === '/meetings/record-now'
              ? { enabled: response.enabled, busy, active: busy ? 1 : 0, limit: 1 }
              : response,
        },
      }) as never,
  )
  vi.mocked(api.post).mockImplementation(async () => ({ data: { data: response } }) as never)
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
  client.clear()
})

async function render(canManage = true, value = meeting) {
  await act(async () => {
    root.render(
      <QueryClientProvider client={client}>
        <ExternalRecordingControls meeting={value} canManage={canManage} />
      </QueryClientProvider>,
    )
  })
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 10))
  })
}

describe('external recording controls', () => {
  it('disables sending while occupied, including the context menu action', async () => {
    busy = true
    await render()
    expect(container.textContent).toMatch(/busy/i)
    expect(
      Array.from(container.querySelectorAll('button')).find((button) =>
        button.textContent?.includes('Send recording bot'),
      )?.disabled,
    ).toBe(true)
    await act(async () => {
      container
        .querySelector('section')!
        .dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, clientX: 10, clientY: 10 }))
    })
    expect(container.querySelector<HTMLButtonElement>('[role="menuitem"]')?.disabled).toBe(true)
    expect(api.post).not.toHaveBeenCalled()
  })

  it('sends a bot from an existing external meeting', async () => {
    await render()
    await act(async () => {
      Array.from(container.querySelectorAll('button'))
        .find((button) => button.textContent?.includes('Send recording bot'))!
        .click()
    })
    expect(api.post).toHaveBeenCalledWith('/meetings/meeting/external-recording')
  })

  it('lets the manager stop their bot even when capacity is busy', async () => {
    busy = true
    response.recording = {
      id: 'attempt',
      state: 'waiting_room',
      error: null,
      canRetryImport: false,
      updatedAt: '2026-10-06T10:00:00Z',
    }
    await render()
    expect(container.textContent).toContain('Waiting for host admission')
    await act(async () => {
      Array.from(container.querySelectorAll('button'))
        .find((button) => button.textContent?.includes('Stop recording bot'))!
        .click()
    })
    expect(api.post).toHaveBeenCalledWith('/meetings/meeting/external-recording/stop')
  })

  it('keeps recording control hidden from read-only attendees', async () => {
    response.recording = {
      id: 'attempt',
      state: 'joined_recording',
      error: null,
      canRetryImport: false,
      updatedAt: '2026-10-06T10:00:00Z',
    }
    await render(false)
    expect(container.textContent).toContain('Recording')
    expect(container.querySelector('button')).toBeNull()
  })

  it('does not offer a bot for in-app meetings', async () => {
    await render(true, { ...meeting, platform: 'AGENCYOS' })
    expect(container.textContent).toBe('')
    expect(api.get).not.toHaveBeenCalled()
  })

  it('explains disabled recording without permitting dispatch', async () => {
    response.enabled = false
    await render()
    expect(container.textContent).toContain('External recording is not configured')
    expect(
      Array.from(container.querySelectorAll('button')).find((button) =>
        button.textContent?.includes('Send recording bot'),
      )?.disabled,
    ).toBe(true)
  })

  it('refreshes recording playback after a completed import', async () => {
    response.recording = {
      id: 'attempt',
      state: 'completed',
      error: null,
      canRetryImport: false,
      updatedAt: '2026-10-06T10:00:00Z',
    }
    const invalidate = vi.spyOn(client, 'invalidateQueries')
    await render()
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['meetings'] })
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['meeting-recording-url', 'meeting'] })
  })
})
