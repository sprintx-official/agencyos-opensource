import { describe, expect, it } from 'vitest'
import { SERVER_INSTRUCTIONS, serverInstructionsFor } from './mcp.server'

describe('GitHub MCP instructions', () => {
  it('routes mapped private repository access through AgencyOS tools and snapshots', () => {
    expect(SERVER_INSTRUCTIONS).toContain('Do not use GitHub CLI')
    expect(SERVER_INSTRUCTIONS).toContain('get_repository_commits')
    expect(SERVER_INSTRUCTIONS).toContain('list_pull_requests')
    expect(SERVER_INSTRUCTIONS).toContain('recorded push time')
    expect(SERVER_INSTRUCTIONS).toContain('prepared local repository snapshots')
  })

  it('directs global task reads through the role-scoped task tool', () => {
    expect(SERVER_INSTRUCTIONS).toContain('get_tasks')
    expect(SERVER_INSTRUCTIONS).toContain('OWNER and HR')
    expect(SERVER_INSTRUCTIONS).toContain('BD and BUILDER')
    expect(SERVER_INSTRUCTIONS).toContain('permission-scoped')
  })

  it('treats published status as the portfolio evidence approval boundary', () => {
    expect(SERVER_INSTRUCTIONS).toContain('search_portfolio')
    expect(SERVER_INSTRUCTIONS).toContain('get_portfolio')
    expect(SERVER_INSTRUCTIONS).toContain('expose only')
    expect(SERVER_INSTRUCTIONS).toContain('PUBLISHED entries')
  })

  it('does not advertise portfolio evidence to Ghazi-scoped clients', () => {
    const instructions = serverInstructionsFor({
      patId: 'pat',
      userId: 'user',
      role: 'BD',
      scopes: ['bd:redact-finance'],
    })
    expect(instructions).not.toContain('search_portfolio')
    expect(instructions).not.toContain('get_portfolio')
  })
})
