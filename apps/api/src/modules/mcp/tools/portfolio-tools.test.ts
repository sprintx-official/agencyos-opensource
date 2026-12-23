import { beforeEach, describe, expect, it, vi } from 'vitest'

const evidence = vi.hoisted(() => ({ search: vi.fn(), get: vi.fn() }))
vi.mock('../../portfolio/portfolio-evidence.service', () => ({
  searchPublishedPortfolio: evidence.search,
  getPublishedPortfolioEvidence: evidence.get,
}))
vi.mock('../mcp.audit', () => ({ writeAuditLog: vi.fn() }))

import { getPortfolioTool } from './get-portfolio'
import { searchPortfolioTool } from './search-portfolio'

const context = { patId: 'pat-1', userId: 'user-1', role: 'BD', scopes: ['bd:read'] }

beforeEach(() => vi.clearAllMocks())

describe('portfolio evidence tools', () => {
  it('offers published evidence search to MCP', async () => {
    evidence.search.mockResolvedValue({ data: [], totalCount: 0, hasMore: false })
    const result = await searchPortfolioTool.run({ query: 'fintech' }, context)

    expect(result.ok).toBe(true)
    expect(evidence.search).toHaveBeenCalledWith({ query: 'fintech', limit: 20 })
  })

  it('does not reveal an unpublished or missing portfolio entry', async () => {
    evidence.get.mockResolvedValue(null)
    const result = await getPortfolioTool.run(
      { portfolioId: '00000000-0000-4000-8000-000000000001', chunk: 1 },
      context,
    )

    expect(result.ok).toBe(false)
    if (result.ok) throw new Error('Expected missing portfolio evidence')
    expect(result.error?.code).toBe('not_found')
  })

  it('keeps portfolio tools unavailable to Ghazi-scoped sessions', async () => {
    const result = await searchPortfolioTool.run(
      { query: 'fintech' },
      { ...context, scopes: ['bd:read', 'bd:redact-finance'] },
    )

    expect(result.ok).toBe(false)
    if (result.ok) throw new Error('Expected Ghazi access to be denied')
    expect(result.error?.code).toBe('access_denied')
    expect(evidence.search).not.toHaveBeenCalled()
  })
})
