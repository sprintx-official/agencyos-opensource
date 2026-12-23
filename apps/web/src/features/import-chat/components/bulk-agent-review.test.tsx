// @vitest-environment jsdom
import { act, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  patch: vi.fn(),
  error: vi.fn(),
  success: vi.fn(),
}))
vi.mock('@/shared/lib/api', () => ({
  api: mocks,
  extractErrorMessage: (_: unknown, message: string) => message,
}))
vi.mock('@/shared/components/money', () => ({
  Mask: ({ children }: { children: ReactNode }) => <>{children}</>,
  useHideFinance: () => false,
}))
vi.mock('sonner', () => ({ toast: { error: mocks.error, success: mocks.success } }))
import { BulkAgentReview } from './bulk-agent-review'
const message = {
  id: 'm1',
  content: 'Build login. Pay £600. Ship Friday.',
  contentDigest: 'a'.repeat(32),
  sentAt: '2026-10-22T00:00:00Z',
  senderName: 'Client',
  review: { approved: false, detectionStatus: 'complete', redactions: [{ start: 13, end: 22 }] },
}
let serverMessages = [message]
let root: Root
let container: HTMLDivElement
let client: QueryClient
beforeEach(() => {
  vi.resetAllMocks()
  sessionStorage.clear()
  serverMessages = [message]
  mocks.get.mockImplementation(async (url: string) => ({
    data: {
      data: url.includes('/messages/')
        ? serverMessages.find((item) => url.includes(`/messages/${item.id}/`))
        : { messages: serverMessages, nextCursor: null },
    },
  }))
  mocks.post.mockResolvedValue({ data: { data: { jobId: 'job1', status: 'PENDING' } } })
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
  await act(async () => {
    root.render(
      <QueryClientProvider client={client}>
        <BulkAgentReview conversationId="c1" userId="u1" onClose={() => {}} />
      </QueryClientProvider>,
    )
    await new Promise((resolve) => setTimeout(resolve, 30))
  })
  await act(() => new Promise((resolve) => setTimeout(resolve, 20)))
}
async function click(text: string) {
  const button = [...container.querySelectorAll('button')].find(
    (b) => b.textContent?.includes(text) || b.getAttribute('aria-label')?.includes(text),
  )!
  expect(button).toBeTruthy()
  await act(async () => {
    button.click()
    await new Promise((r) => setTimeout(r, 20))
  })
}
describe('bulk saved chat review', () => {
  it('shows expanded messages and saves approval immediately', async () => {
    await mount()
    expect(container.querySelector('mark')?.textContent).toBe('Pay £600.')
    expect(container.querySelectorAll('details')).toHaveLength(0)
    expect(mocks.patch).not.toHaveBeenCalled()
    await click('Approve for agents')
    expect(mocks.patch).toHaveBeenCalledWith('/import/messages/m1/agent-review', {
      ...message.review,
      approved: true,
      contentDigest: message.contentDigest,
    })
  })
  it('starts an asynchronous AI scan and retains its job id without storing chat text', async () => {
    await mount()
    mocks.get.mockImplementation(async (url: string) => ({
      data: {
        data: url.includes('/jobs/')
          ? { jobId: 'job1', status: 'PROCESSING' }
          : { messages: [message], nextCursor: null },
      },
    }))
    await click('Scan with AI')
    expect(mocks.post).toHaveBeenCalledWith('/import/conversations/c1/agent-review')
    expect(sessionStorage.getItem('agent-review-job:u1:c1')).toBe('job1')
    expect(container.textContent).toContain('Scanning')
    expect(mocks.patch).not.toHaveBeenCalled()
  })
  it('keeps failed saves in the panel for re-review', async () => {
    await mount()
    mocks.patch.mockRejectedValue({ response: { status: 409 } })
    await click('Approve for agents')
    expect(mocks.error).toHaveBeenCalled()
    expect(mocks.success).not.toHaveBeenCalled()
  })
  it('approves multiple selected messages while preserving each redaction', async () => {
    serverMessages = [message, { ...message, id: 'm2', contentDigest: 'b'.repeat(32) }]
    await mount()
    const selectAll = container.querySelector<HTMLInputElement>(
      'input[aria-label="Select all messages on this page"]',
    )!
    expect(selectAll).toBeTruthy()
    await act(() => selectAll.click())
    await click('Approve selected (2)')
    expect(mocks.patch).toHaveBeenCalledTimes(2)
    expect(mocks.patch).toHaveBeenCalledWith('/import/messages/m2/agent-review', {
      ...message.review,
      approved: true,
      contentDigest: 'b'.repeat(32),
    })
  })
  it('reports partial failures without claiming all messages were approved', async () => {
    serverMessages = [message, { ...message, id: 'm2' }]
    mocks.patch
      .mockResolvedValueOnce({ data: {} })
      .mockRejectedValueOnce({ response: { status: 409 } })
    await mount()
    await act(() =>
      container
        .querySelector<HTMLInputElement>('input[aria-label="Select all messages on this page"]')!
        .click(),
    )
    await click('Approve selected (2)')
    expect(mocks.error).toHaveBeenCalledWith(
      '1 message could not be saved. Reload and review it again.',
    )
    expect(mocks.success).toHaveBeenCalledWith('1 message approved')
  })
  it('can bulk approve edited redactions on previously approved messages', async () => {
    serverMessages = [{ ...message, review: { ...message.review, approved: true } }]
    await mount()
    await click('Edit hidden text')
    await click('Redaction 1')
    const selectAll = container.querySelector<HTMLInputElement>(
      'input[aria-label="Select all messages on this page"]',
    )!
    expect(selectAll.disabled).toBe(false)
    await act(() => selectAll.click())
    await click('Approve selected (1)')
    expect(mocks.patch).toHaveBeenCalledWith('/import/messages/m1/agent-review', {
      approved: true,
      detectionStatus: 'complete',
      redactions: [],
      contentDigest: message.contentDigest,
    })
  })
  it('drops an old bulk draft after inline edits refresh the message', async () => {
    await mount()
    await click('Edit hidden text')
    await click('Redaction 1')
    serverMessages = [
      {
        ...message,
        review: {
          ...message.review,
          redactions: [
            { start: 0, end: 5 },
            { start: 13, end: 22 },
          ],
        },
      },
    ]
    await act(async () => {
      client.setQueryData(['import-agent-review', 'm1'], serverMessages[0])
      await client.invalidateQueries({ queryKey: ['bulk-agent-review'] })
    })
    await act(() => new Promise((r) => setTimeout(r, 20)))
    await act(() =>
      container
        .querySelector<HTMLInputElement>('input[aria-label="Select all messages on this page"]')!
        .click(),
    )
    await click('Approve selected (1)')
    expect(mocks.patch).toHaveBeenCalledWith('/import/messages/m1/agent-review', {
      approved: true,
      detectionStatus: 'complete',
      contentDigest: message.contentDigest,
      redactions: [
        { start: 0, end: 5 },
        { start: 13, end: 22 },
      ],
    })
  })
  it('rejects bulk approval when inline edits have not reached the bulk page yet', async () => {
    await mount()
    await click('Edit hidden text')
    await click('Redaction 1')
    await act(() =>
      container
        .querySelector<HTMLInputElement>('input[aria-label="Select all messages on this page"]')!
        .click(),
    )
    serverMessages = [
      {
        ...message,
        review: {
          ...message.review,
          redactions: [
            { start: 0, end: 5 },
            { start: 13, end: 22 },
          ],
        },
      },
    ]
    await click('Approve selected (1)')
    expect(mocks.patch).not.toHaveBeenCalled()
    expect(mocks.error).toHaveBeenCalled()
  })
  it('does not race an in-flight inline message save', async () => {
    await mount()
    await act(() =>
      container
        .querySelector<HTMLInputElement>('input[aria-label="Select all messages on this page"]')!
        .click(),
    )
    let finish!: () => void
    const mutation = client.getMutationCache().build(client, {
      mutationKey: ['import-agent-review-write', 'm1'],
      mutationFn: () =>
        new Promise<void>((resolve) => {
          finish = resolve
        }),
    })
    let saving!: Promise<void>
    await act(() => {
      saving = mutation.execute(undefined)
    })
    await click('Approve selected (1)')
    expect(mocks.patch).not.toHaveBeenCalled()
    await act(async () => {
      finish()
      await saving
    })
  })
})
