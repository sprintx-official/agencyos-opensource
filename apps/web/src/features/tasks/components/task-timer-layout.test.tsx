// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('../api', () => ({
  getTaskActiveTimers: () => Promise.resolve({ data: { data: [] } }),
  startTaskTimer: vi.fn(),
  stopTaskTimer: vi.fn(),
}))

import { TaskTimer } from './task-timer'

const roots: Root[] = []
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
})

describe('TaskTimer detail presentation', () => {
  it('renders the ClickUp-style track-time row with the logged duration', () => {
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    roots.push(root)
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })

    act(() => {
      root.render(
        <QueryClientProvider client={client}>
          <TaskTimer taskId="task-1" totalLogged={1.5} estimate={3} compactOnDesktop />
        </QueryClientProvider>,
      )
    })

    expect(container.textContent).toContain('Track time')
    expect(container.textContent).toContain('1h 30m')
    expect(container.querySelector('[aria-label="Start timer"]')).not.toBeNull()
    expect(container.querySelector('[role="progressbar"]')).toBeNull()

    const trackLabel = [...container.querySelectorAll('span')].find(
      (element) => element.textContent === 'Track time',
    )
    const duration = [...container.querySelectorAll('span')].find(
      (element) => element.textContent === '1h 30m',
    )

    expect(trackLabel?.className).toContain('text-xs')
    expect(trackLabel?.className).toContain('lg:w-[118px]')
    expect(duration?.className).toContain('text-xs')
    expect(container.querySelector('[data-testid="task-timer-controls"]')?.className).not.toContain(
      'ml-auto',
    )
  })

  it('shows and opens the manual log-time action', () => {
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    roots.push(root)
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const onLoggedClick = vi.fn()

    act(() => {
      root.render(
        <QueryClientProvider client={client}>
          <TaskTimer
            taskId="task-1"
            totalLogged={1}
            estimate={3}
            compactOnDesktop
            onLoggedClick={onLoggedClick}
          />
        </QueryClientProvider>,
      )
    })

    const logTime = [...container.querySelectorAll('button')].find(
      (button) => button.textContent === 'Log time',
    )

    act(() => logTime?.click())

    expect(onLoggedClick).toHaveBeenCalledOnce()
  })
})
