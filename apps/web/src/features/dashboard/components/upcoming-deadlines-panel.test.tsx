import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { DashboardStats } from '../types'
import { UpcomingDeadlinesPanel } from './upcoming-deadlines-panel'

describe('UpcomingDeadlinesPanel', () => {
  it('renders the deadline response returned by the dashboard API', () => {
    const items = [
      {
        id: 'deliverable-1',
        name: 'Launch proposal',
        endDate: new Date(Date.now() + 86_400_000).toISOString(),
        status: 'IN_PROGRESS',
        project: { id: 'project-1', name: 'Mission Control' },
      },
    ] satisfies DashboardStats['upcomingDeadlines']

    const html = renderToStaticMarkup(<UpcomingDeadlinesPanel items={items} />)
    expect(html).toContain('Launch proposal')
    expect(html).toContain('Mission Control')
  })
})
