// @vitest-environment jsdom

import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { OpportunityInfo } from '@agencyos/types'
import { OpportunityPipeline } from './opportunity-pipeline'

function opportunity(overrides?: Partial<OpportunityInfo>): OpportunityInfo {
  return {
    id: 'opportunity-1',
    title: 'Full-Stack AI Developer Needed',
    description: '',
    type: 'JOB',
    status: 'PURSUING',
    platform: 'UPWORK',
    sourceUrl: null,
    postedAt: '2026-07-14T00:00:00.000Z',
    budget: '500',
    budgetType: 'FIXED',
    budgetRaw: null,
    duration: null,
    deliveryDays: null,
    category: null,
    subcategory: null,
    techStack: ['React'],
    responseCount: 0,
    references: [],
    additionalInfo: null,
    metadata: null,
    accountContactId: null,
    accountId: null,
    conversationId: null,
    sourceMessageId: null,
    assignedToId: 'user-1',
    salesChannelId: null,
    lostReason: null,
    lostNote: null,
    createdAt: '2026-07-14T00:00:00.000Z',
    updatedAt: '2026-07-14T00:00:00.000Z',
    assignedTo: {
      id: 'user-1',
      firstName: 'John',
      lastName: 'Smith',
    },
    ...overrides,
  }
}

describe('OpportunityPipeline', () => {
  it('shows the assigned user on the card', () => {
    const queryClient = new QueryClient()
    const html = renderToStaticMarkup(
      <QueryClientProvider client={queryClient}>
        <OpportunityPipeline
          columns={[
            {
              status: 'PURSUING',
              total: 1,
              opportunities: [opportunity()],
            },
          ]}
          allOpportunities={[opportunity()]}
          onStatusChange={() => {}}
          onOpportunityClick={() => {}}
          onAssigneeChange={() => {}}
        />
      </QueryClientProvider>,
    )

    expect(html).toContain('John Smith')
  })
})
