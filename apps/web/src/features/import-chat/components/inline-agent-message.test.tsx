// @vitest-environment jsdom
import { act, type ReactNode } from 'react'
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
  extractErrorMessage: (_: unknown, fallback: string) => fallback,
}))
vi.mock('@/shared/lib/auth', () => ({
  useAuthStore: (select: (value: unknown) => unknown) => select({ user: { role: mocks.role } }),
}))
vi.mock('@/shared/components/money', () => ({
  useHideFinance: () => mocks.hidden,
  Mask: ({ children }: { children: ReactNode }) => <>{children}</>,
}))
vi.mock('sonner', () => ({ toast: { error: mocks.error, success: mocks.success } }))
import { InlineAgentMessage } from './inline-agent-message'
import { AgentApprovalAction } from './agent-approval-action'
const content = '🚀 Build login. Pay £50. Ship Friday.'
const initial = {
  content,
  contentDigest: 'a'.repeat(32),
  review: { approved: true, detectionStatus: 'complete', redactions: [{ start: 15, end: 23 }] },
}
let root: Root
let container: HTMLDivElement
let client: QueryClient
beforeEach(() => {
  vi.clearAllMocks()
  mocks.role = 'OWNER'
  mocks.hidden = false
  mocks.get.mockResolvedValue({ data: { data: initial } })
  mocks.patch.mockResolvedValue({ data: {} })
})
afterEach(async () => {
  if (root) await act(() => root.unmount())
  client?.clear()
  container?.remove()
  window.getSelection()?.removeAllRanges()
})
async function flush() {
  await act(() => new Promise((r) => setTimeout(r, 20)))
}
async function mount() {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
  await act(() =>
    root.render(
      <QueryClientProvider client={client}>
        <AgentApprovalAction messageId="m1" content={content} />
        <InlineAgentMessage messageId="m1" content={content} />
        <p id="other-message">Other message</p>
      </QueryClientProvider>,
    ),
  )
  await flush()
}
async function select(start: number, end: number, outside = false) {
  const element = container.querySelector('[data-agent-message-text]')!
  const text = element.querySelector('span')!.firstChild!
  const range = document.createRange()
  range.setStart(text, start)
  if (outside) range.setEnd(container.querySelector('#other-message')!.firstChild!, 3)
  else range.setEnd(text, end)
  window.getSelection()!.removeAllRanges()
  window.getSelection()!.addRange(range)
  await act(() => element.dispatchEvent(new MouseEvent('mouseup', { bubbles: true })))
}
async function click(label: string) {
  const button = [...document.querySelectorAll('button')].find((b) =>
    b.textContent?.includes(label),
  )!
  expect(button).toBeTruthy()
  await act(() => button.click())
  await flush()
}
describe('inline chat redactions', () => {
  it('hides selected Unicode text, preserves existing ranges and resets approval', async () => {
    await mount()
    await select(3, 14)
    await click('Hide from agents')
    expect(mocks.patch).toHaveBeenCalledWith('/import/messages/m1/agent-review', {
      contentDigest: 'a'.repeat(32),
      approved: false,
      detectionStatus: 'complete',
      redactions: [
        { start: 2, end: 13 },
        { start: 15, end: 23 },
      ],
    })
    expect(container.querySelectorAll('mark')).toHaveLength(2)
    expect(
      client.getQueryData<{ review: { approved: boolean } }>(['import-agent-review', 'm1'])?.review
        .approved,
    ).toBe(false)
  })
  it('restores just the clicked highlight without opening a panel', async () => {
    await mount()
    await act(() => container.querySelector<HTMLElement>('mark')!.click())
    await click('Restore text')
    expect(mocks.patch).toHaveBeenCalledWith('/import/messages/m1/agent-review', {
      contentDigest: 'a'.repeat(32),
      approved: false,
      detectionStatus: 'complete',
      redactions: [],
    })
    expect(container.querySelector('mark')).toBeNull()
    expect(document.querySelector('aside')).toBeNull()
  })
  it('keeps saved highlights on failed saves', async () => {
    mocks.patch.mockRejectedValue({ response: { status: 409 } })
    await mount()
    await act(() => container.querySelector<HTMLElement>('mark')!.click())
    await click('Restore text')
    expect(container.querySelectorAll('mark')).toHaveLength(1)
    expect(mocks.error).toHaveBeenCalled()
    expect(mocks.success).not.toHaveBeenCalled()
  })
  it('rejects selections spanning another message', async () => {
    await mount()
    await select(0, 0, true)
    expect(document.body.textContent).not.toContain('Hide from agents')
    expect(mocks.patch).not.toHaveBeenCalled()
  })
  it.each(['BUILDER', 'CLIENT'])('does not enable editing for %s', async (role) => {
    mocks.role = role
    await mount()
    expect(mocks.get).not.toHaveBeenCalled()
    expect(container.querySelector('mark')).toBeNull()
  })
  it('does not enable editing while finance is hidden', async () => {
    mocks.hidden = true
    await mount()
    expect(mocks.get).not.toHaveBeenCalled()
    expect(container.querySelector('mark')).toBeNull()
  })
  it('does not write against changed message content', async () => {
    await mount()
    mocks.get.mockResolvedValue({ data: { data: { ...initial, content: 'Changed text' } } })
    await act(() => container.querySelector<HTMLElement>('mark')!.click())
    await click('Restore text')
    expect(mocks.patch).not.toHaveBeenCalled()
    expect(mocks.error).toHaveBeenCalled()
  })
  it('dismisses the action with Escape without changing the message', async () => {
    await mount()
    await select(3, 14)
    expect(document.querySelector('[role="toolbar"]')).not.toBeNull()
    await act(() => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
      container
        .querySelector('[data-agent-message-text]')!
        .dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape', bubbles: true }))
    })
    expect(document.querySelector('[role="toolbar"]')).toBeNull()
    expect(mocks.patch).not.toHaveBeenCalled()
  })
  it('supports restoring a highlight from the keyboard', async () => {
    await mount()
    await act(() =>
      container
        .querySelector('mark')!
        .dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })),
    )
    await click('Restore text')
    expect(container.querySelector('mark')).toBeNull()
  })
  it('disables approval until the redaction save finishes', async () => {
    mocks.get.mockResolvedValue({
      data: { data: { ...initial, review: { ...initial.review, approved: false } } },
    })
    let finish!: () => void
    mocks.patch.mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = () => resolve({ data: {} })
        }),
    )
    await mount()
    await select(3, 14)
    const hide = [...document.querySelectorAll('button')].find(
      (button) => button.textContent === 'Hide from agents',
    )!
    await act(() => hide.click())
    await flush()
    const approve = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Approve for agents"]',
    )!
    expect(approve.disabled).toBe(true)
    expect(mocks.patch).toHaveBeenCalledTimes(1)
    await act(() => finish())
    await flush()
    expect(approve.disabled).toBe(false)
  })
})
