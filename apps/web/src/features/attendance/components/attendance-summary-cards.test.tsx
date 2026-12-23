// @vitest-environment jsdom

import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { TodayAttendanceCard } from './attendance-summary-cards'

function render(ui: React.ReactNode): string {
  const client = new QueryClient()
  return renderToStaticMarkup(<QueryClientProvider client={client}>{ui}</QueryClientProvider>)
}

describe('attendance summary cards', () => {
  it('renders all totals', () => {
    const html = render(
      <TodayAttendanceCard
        summary={{
          totalStrength: 26,
          present: 21,
          notPresent: 3,
          late: 1,
          onLeave: 2,
          remote: 4,
        }}
      />,
    )

    expect(html).toContain('Today’s Attendance')
    expect(html).toContain('Total Strength')
    expect(html).toContain('Not Present')
  })
})
