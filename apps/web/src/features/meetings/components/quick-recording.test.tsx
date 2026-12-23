// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '@/shared/lib/api'
import { QuickRecording } from './quick-recording'

vi.mock('@/shared/lib/api', () => ({ api: { get: vi.fn(), post: vi.fn() } }))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
let container: HTMLDivElement
let root: ReturnType<typeof createRoot>
let client: QueryClient
let enabled: boolean
let busy: boolean
const link = 'https://meet.google.com/zdd-asoj-vch'
const response = {
  enabled: true,
  meeting: {
    id: 'meeting',
    title: 'Google Meet recording',
    platform: 'GOOGLE_MEET',
    meetingLink: link,
  },
  recording: {
    id: 'attempt',
    state: 'waiting_room',
    error: null,
    canRetryImport: false,
    updatedAt: new Date().toISOString(),
  },
}
beforeEach(() => {
  vi.resetAllMocks()
  enabled = true
  busy = false
  vi.mocked(api.get).mockImplementation(
    async (url) =>
      ({
        data: {
          data:
            url === '/meetings/record-now'
              ? { enabled, busy, active: busy ? 1 : 0, limit: 1 }
              : response,
        },
      }) as never,
  )
  vi.mocked(api.post).mockResolvedValue({ data: { data: response } } as never)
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
async function render() {
  await act(async () =>
    root.render(
      <MemoryRouter>
        <QueryClientProvider client={client}>
          <QuickRecording />
        </QueryClientProvider>
      </MemoryRouter>,
    ),
  )
  await settle()
}
async function settle() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 15))
  })
}
async function enter(value: string) {
  await act(async () => {
    const input = container.querySelector('input')!
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}
async function submit() {
  await act(async () =>
    container
      .querySelector('form')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })),
  )
  await settle()
}
describe('quick recording form', () => {
  it('recovers its existing request while busy after a committed response is lost', async () => {
    vi.mocked(api.post).mockImplementationOnce(async () => {
      busy = true
      throw new Error('response lost')
    })
    await render()
    await enter(link)
    await submit()
    expect(container.querySelector('button')?.disabled).toBe(false)
    await submit()
    const calls = vi.mocked(api.post).mock.calls
    expect(calls).toHaveLength(2)
    expect(calls[1][1]).toEqual(calls[0][1])
    expect(container.textContent).toContain('Stop recording bot')
  })

  it('shows a raced capacity rejection inline and preserves the pasted link', async () => {
    vi.mocked(api.post).mockImplementation(async () => {
      busy = true
      throw {
        response: {
          data: {
            error: {
              code: 'RECORDER_BUSY',
              message: 'Recording bot is busy with another meeting. Try again when it finishes.',
            },
          },
        },
      }
    })
    await render()
    await enter(link)
    await submit()
    expect(container.textContent).toMatch(/busy/i)
    expect(container.querySelector('input')?.value).toBe(link)
    expect(container.querySelector('button')?.disabled).toBe(true)
    expect(container.querySelector('a')).toBeNull()
  })

  it('explains occupied capacity and prevents sending until it becomes available', async () => {
    busy = true
    await render()
    await enter(link)
    expect(container.textContent).toMatch(/busy/i)
    expect(container.querySelector('button')?.disabled).toBe(true)
    await submit()
    expect(api.post).not.toHaveBeenCalled()
    busy = false
    await act(async () => {
      await client.invalidateQueries({ queryKey: ['quick-meeting-recording-configuration'] })
    })
    await settle()
    expect(container.querySelector('button')?.disabled).toBe(false)
    await submit()
    expect(api.post).toHaveBeenCalledTimes(1)
  })

  it('detects the platform and sends a bot without the meeting form', async () => {
    await render()
    await enter(link)
    expect(container.textContent).toContain('Google Meet')
    await submit()
    expect(api.post).toHaveBeenCalledWith('/meetings/record-now', {
      meetingLink: link,
      requestId: expect.any(String),
    })
    expect(container.textContent).toContain('Waiting for host admission')
    expect(container.textContent).toContain('Stop recording bot')
    expect(container.querySelector('a')?.getAttribute('href')).toBe('/meetings/meeting')
  })
  it('prevents submission when recording is not configured', async () => {
    enabled = false
    await render()
    await enter(link)
    await submit()
    expect(api.post).not.toHaveBeenCalled()
    expect(container.textContent).toContain('External recording is not configured')
    expect(container.querySelector('button')?.disabled).toBe(true)
  })
  it('rejects unsupported URLs without a request', async () => {
    await render()
    await enter('https://example.com/meeting')
    await submit()
    expect(api.post).not.toHaveBeenCalled()
    expect(container.querySelector('button')?.disabled).toBe(true)
  })
  it('ignores repeated submit events while a request is pending', async () => {
    let finish!: (value: never) => void
    vi.mocked(api.post).mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = resolve
        }),
    )
    await render()
    await enter(link)
    await submit()
    await submit()
    expect(api.post).toHaveBeenCalledTimes(1)
    await act(async () => finish({ data: { data: response } } as never))
  })
  it('reuses the request UUID after a network failure', async () => {
    vi.mocked(api.post).mockRejectedValueOnce(new Error('network error'))
    await render()
    await enter(link)
    await submit()
    await submit()
    const calls = vi.mocked(api.post).mock.calls
    expect(calls).toHaveLength(2)
    expect(calls[0][1]).toEqual(calls[1][1])
  })
  it('starts a different request when the user changes the meeting link', async () => {
    vi.mocked(api.post).mockRejectedValueOnce(new Error('network error'))
    await render()
    await enter(link)
    await submit()
    await enter('https://zoom.us/j/123456789')
    await submit()
    const calls = vi.mocked(api.post).mock.calls
    expect(calls[0][1]).not.toEqual(calls[1][1])
  })
})
