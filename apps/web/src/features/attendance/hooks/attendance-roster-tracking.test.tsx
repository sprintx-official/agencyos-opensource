// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { expect, it, vi } from 'vitest'
import { useYearlyRoster } from './use-yearly-attendance'
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
vi.mock('@/shared/lib/api', () => ({ api: { get: vi.fn() } }))
it('filters excluded employees from yearly selection while preserving the full holiday roster and restores them when enabled', async () => {
  const client = new QueryClient()
  const users = [
    { id: 'tracked', firstName: 'Sara', attendanceTracked: true },
    { id: 'excluded', firstName: 'Ali', attendanceTracked: false },
  ]
  client.setQueryData(['users', 'yearly-roster'], users)
  function Roster() {
    const tracked = useYearlyRoster(true, true)
    const all = useYearlyRoster(true)
    return (
      <>
        <div data-testid="tracked">{tracked.data?.map((user) => user.id).join(',')}</div>
        <div data-testid="all">{all.data?.map((user) => user.id).join(',')}</div>
      </>
    )
  }
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  try {
    await act(async () =>
      root.render(
        <QueryClientProvider client={client}>
          <Roster />
        </QueryClientProvider>,
      ),
    )
    expect(container.querySelector('[data-testid="tracked"]')?.textContent).toBe('tracked')
    expect(container.querySelector('[data-testid="all"]')?.textContent).toBe('tracked,excluded')
    await act(async () => {
      client.setQueryData(
        ['users', 'yearly-roster'],
        users.map((user) => ({ ...user, attendanceTracked: true })),
      )
      await new Promise((resolve) => setTimeout(resolve, 0))
    })
    expect(container.querySelector('[data-testid="tracked"]')?.textContent).toBe('tracked,excluded')
  } finally {
    await act(async () => root.unmount())
    container.remove()
    client.clear()
  }
})
