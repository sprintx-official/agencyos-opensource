// @vitest-environment jsdom
import { act, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { expect, it, vi } from 'vitest'
const mocks = vi.hoisted(() => ({ get: vi.fn(), patch: vi.fn() }))
vi.mock('@/shared/lib/api', () => ({ api: mocks }))
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }))
vi.mock('@/shared/components/money', () => ({
  Mask: ({ children }: { children: ReactNode }) => <>{children}</>,
  useHideFinance: () => false,
}))
import { SavedAgentReview } from './saved-agent-review'
it('does not let an older panel draft overwrite an inline redaction', async () => {
  const saved = {
    content: 'Build login. Pay £600.',
    contentDigest: 'a'.repeat(32),
    review: { approved: true, detectionStatus: 'complete', redactions: [{ start: 13, end: 22 }] },
  }
  mocks.get.mockResolvedValue({ data: { data: saved } })
  mocks.patch.mockResolvedValue({ data: {} })
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  try {
    await act(() =>
      root.render(
        <QueryClientProvider client={client}>
          <SavedAgentReview messageId="m1" onClose={() => {}} />
        </QueryClientProvider>,
      ),
    )
    await act(() => new Promise((r) => setTimeout(r, 20)))
    const find = (text: string) =>
      [...container.querySelectorAll('button')].find((button) =>
        button.textContent?.includes(text),
      )!
    await act(() => find('Edit hidden text').click())
    await act(() => find('Redaction 1').click())
    await act(() =>
      client.setQueryData(['import-agent-review', 'm1'], {
        ...saved,
        review: {
          ...saved.review,
          approved: false,
          redactions: [
            { start: 0, end: 5 },
            { start: 13, end: 22 },
          ],
        },
      }),
    )
    await act(() => new Promise((r) => setTimeout(r, 20)))
    const save = find('Save review')
    expect(save.disabled).toBe(true)
    await act(() => save.click())
    expect(mocks.patch).not.toHaveBeenCalled()
  } finally {
    await act(() => root.unmount())
    client.clear()
    container.remove()
  }
})
