// @vitest-environment jsdom

import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AxiosError } from 'axios'
import { describe, expect, it, vi } from 'vitest'
import { useCandidate } from './api'

const get = vi.hoisted(() => vi.fn())
vi.mock('@/shared/lib/api', () => ({ api: { get } }))
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

describe('useCandidate', () => {
  it('reports a 404 at once instead of retrying', async () => {
    get.mockRejectedValue(
      new AxiosError('not found', undefined, undefined, undefined, { status: 404 } as never),
    )
    let failed = false
    function Probe() {
      failed = useCandidate('c1').isError
      return null
    }
    const root = createRoot(document.createElement('div'))
    await act(async () => {
      root.render(
        <QueryClientProvider client={new QueryClient()}>
          <Probe />
        </QueryClientProvider>,
      )
    })
    await act(() => vi.waitFor(() => expect(failed).toBe(true)))
    expect(get).toHaveBeenCalledOnce()
    act(() => root.unmount())
  })
})
