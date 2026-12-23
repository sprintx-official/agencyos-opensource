// @vitest-environment jsdom

import { act, cloneElement, isValidElement, type ReactElement, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ChannelAnalytics } from '@agencyos/types'

vi.mock('recharts', async (importOriginal) => {
  const original = await importOriginal<typeof import('recharts')>()
  return {
    ...original,
    ResponsiveContainer: ({ children }: { children: ReactNode }) =>
      isValidElement(children)
        ? cloneElement(children as ReactElement<{ width: number; height: number }>, {
            width: 700,
            height: 280,
          })
        : null,
  }
})

import { AnalyticsBarChart, AnalyticsChartTooltip } from './analytics-bar-chart'

const roots: Root[] = []

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
})

describe('AnalyticsBarChart', () => {
  it('keeps the empty state when the selected period has no records', () => {
    const container = render(<AnalyticsBarChart data={[]} />)

    expect(container.textContent).toContain('No data for this period.')
  })

  it('renders impressions as bars and clicks as a line on separate axes', () => {
    const container = render(
      <AnalyticsBarChart
        data={[
          analytics({ date: '2026-08-18T00:00:00.000Z', impressions: 100, clicks: 1 }),
          analytics({ id: 'analytics-2', impressions: 200, clicks: 2 }),
        ]}
      />,
    )

    expect(container.querySelector('.recharts-bar')).not.toBeNull()
    expect(container.querySelector('.recharts-line')).not.toBeNull()
    expect(container.querySelectorAll('.recharts-yAxis')).toHaveLength(2)
    expect(container.textContent).toContain('Impressions')
    expect(container.textContent).toContain('Clicks')
  })

  it('shows per-day CTR in the record tooltip', () => {
    const container = render(
      <AnalyticsChartTooltip
        active
        payload={[
          {
            payload: {
              ...analytics({ impressions: 118, clicks: 1 }),
              label: 'Aug 19',
              ctr: 1 / 1.18,
            },
          },
        ]}
      />,
    )

    expect(container.textContent).toContain('Aug 19')
    expect(container.textContent).toContain('118')
    expect(container.textContent).toContain('1')
    expect(container.textContent).toContain('0.85%')
  })
})

function render(node: ReactNode) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)
  act(() => root.render(node))
  return container
}

function analytics(overrides: Partial<ChannelAnalytics>): ChannelAnalytics {
  return {
    id: 'analytics-1',
    channelId: 'channel-1',
    date: '2026-08-19T00:00:00.000Z',
    impressions: 100,
    clicks: 1,
    conversions: 0,
    spend: '0',
    metadata: null,
    createdById: 'user-1',
    createdAt: '2026-08-19T00:00:00.000Z',
    updatedAt: '2026-08-19T00:00:00.000Z',
    ...overrides,
  }
}
