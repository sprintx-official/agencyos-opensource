// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  patch: vi.fn(),
  error: vi.fn(),
  success: vi.fn(),
  hidden: false,
  role: 'OWNER',
}))
vi.mock('@/shared/lib/api', () => ({
  api: mocks,
  extractErrorMessage: (_: unknown, message: string) => message,
}))
vi.mock('@/shared/lib/auth', () => ({
  useAuthStore: (select: (state: unknown) => unknown) =>
    select({ user: { id: 'u1', role: mocks.role } }),
}))
vi.mock('@/shared/components/money', () => ({ useHideFinance: () => mocks.hidden }))
vi.mock('sonner', () => ({ toast: { error: mocks.error, success: mocks.success } }))
import { AgentApprovalAction } from './agent-approval-action'
let root: Root
let container: HTMLDivElement
let client: QueryClient
beforeEach(() => {
  vi.clearAllMocks()
  mocks.hidden = false
  mocks.role = 'OWNER'
  mocks.get.mockResolvedValue({
    data: {
      data: {
        content: 'Build login. Pay £600.',
        contentDigest: 'a'.repeat(32),
        review: {
          redactions: [{ start: 13, end: 22 }],
          approved: false,
          detectionStatus: 'complete',
        },
      },
    },
  })
  mocks.patch.mockResolvedValue({ data: {} })
})
afterEach(async () => {
  if (root) await act(() => root.unmount())
  client?.clear()
  container?.remove()
})
async function mount() {
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  await act(() =>
    root.render(
      <QueryClientProvider client={client}>
        <AgentApprovalAction messageId="m1" />
      </QueryClientProvider>,
    ),
  )
}
async function approve() {
  const button = container.querySelector<HTMLButtonElement>('button')!
  expect(button).toBeTruthy()
  await act(async () => {
    button.click()
    await new Promise((r) => setTimeout(r, 20))
  })
}
describe('direct message approval', () => {
  it('saves once on click using the current redactions and content digest', async () => {
    await mount()
    expect(mocks.get).not.toHaveBeenCalled()
    await approve()
    expect(mocks.patch).toHaveBeenCalledWith('/import/messages/m1/agent-review', {
      redactions: [{ start: 13, end: 22 }],
      approved: true,
      detectionStatus: 'complete',
      contentDigest: 'a'.repeat(32),
    })
    expect(container.querySelector('button')?.getAttribute('aria-label')).toBe(
      'Agent access approved',
    )
  })
  it('does not show success on stale saves and allows retry', async () => {
    mocks.patch.mockRejectedValueOnce({ response: { status: 409 } })
    await mount()
    await approve()
    expect(mocks.success).not.toHaveBeenCalled()
    expect(container.querySelector('button')?.disabled).toBe(false)
    await approve()
    expect(mocks.get).toHaveBeenCalledTimes(2)
    expect(container.querySelector('button')?.getAttribute('aria-label')).toBe(
      'Agent access approved',
    )
  })
  it('blocks approval while finance is hidden', async () => {
    mocks.hidden = true
    await mount()
    expect(container.querySelector('button')?.disabled).toBe(true)
    await approve()
    expect(mocks.get).not.toHaveBeenCalled()
  })
  it('hides the action from non-reviewer roles', async () => {
    mocks.role = 'BUILDER'
    await mount()
    expect(container.querySelector('button')).toBeNull()
  })
  it('updates approval status when another review revokes access', async () => {
    await mount()
    await approve()
    await act(() =>
      client.setQueryData(['import-agent-review', 'm1'], {
        content: 'Build login. Pay £600.',
        contentDigest: 'a'.repeat(32),
        review: { approved: false, detectionStatus: 'complete', redactions: [] },
      }),
    )
    await act(() => new Promise((r) => setTimeout(r, 20)))
    expect(container.querySelector('button')?.getAttribute('aria-label')).toBe('Approve for agents')
  })
})
