// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'

const apiMock = vi.hoisted(() => ({ post: vi.fn() }))
vi.mock('@/shared/lib/api', () => ({ api: apiMock }))

import { useApplyLeave, useCancelLeave } from './api'

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const roots: Root[] = []

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
  vi.clearAllMocks()
})

describe('leave mutation attendance invalidation', () => {
  it('refreshes chat attendance after applying for leave', async () => {
    apiMock.post.mockResolvedValue({ data: { data: { id: 'leave-1' } } })
    const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } })
    const invalidate = vi.spyOn(client, 'invalidateQueries')
    let apply: ReturnType<typeof useApplyLeave> | undefined
    render(
      <QueryClientProvider client={client}>
        <MutationHarness onApply={(mutation) => (apply = mutation)} />
      </QueryClientProvider>,
    )

    await act(async () =>
      apply?.mutateAsync({
        type: 'ANNUAL',
        kind: 'FULL_DAY',
        startDate: '2026-09-07',
        endDate: '2026-09-07',
        reason: 'Family event',
      }),
    )

    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['attendance', 'chat-status'] })
  })

  it('refreshes chat attendance after cancelling leave', async () => {
    apiMock.post.mockResolvedValue({ data: {} })
    const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } })
    const invalidate = vi.spyOn(client, 'invalidateQueries')
    client.setQueryData(['attendance', 'year', 2026, 'employee-1'], { totalLeave: 1 })
    let cancel: ReturnType<typeof useCancelLeave> | undefined
    render(
      <QueryClientProvider client={client}>
        <MutationHarness onCancel={(mutation) => (cancel = mutation)} />
      </QueryClientProvider>,
    )

    await act(async () => cancel?.mutateAsync('leave-1'))

    expect(client.getQueryState(['attendance', 'year', 2026, 'employee-1'])?.isInvalidated).toBe(
      true,
    )

    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['attendance', 'chat-status'] })
  })
})

function MutationHarness({
  onApply,
  onCancel,
}: {
  onApply?: (mutation: ReturnType<typeof useApplyLeave>) => void
  onCancel?: (mutation: ReturnType<typeof useCancelLeave>) => void
}) {
  const apply = useApplyLeave()
  const cancel = useCancelLeave()
  onApply?.(apply)
  onCancel?.(cancel)
  return null
}

function render(node: React.ReactNode) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)
  act(() => root.render(node))
}
