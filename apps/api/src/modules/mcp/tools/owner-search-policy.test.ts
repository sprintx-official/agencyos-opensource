import { beforeEach, expect, it, vi } from 'vitest'
const search = vi.hoisted(() => ({ messages: vi.fn(), files: vi.fn() }))
vi.mock('../../search/search-messages.service', () => ({ searchMessages: search.messages }))
vi.mock('../../file-intelligence/search.service', () => ({ searchFiles: search.files }))
vi.mock('../mcp.audit', () => ({ writeAuditLog: vi.fn() }))
import { searchMessagesTool } from './search-messages'
import { searchFilesTool } from './search-files'

beforeEach(() => {
  vi.clearAllMocks()
  search.messages.mockResolvedValue({ items: [] })
  search.files.mockResolvedValue({ items: [] })
})
it.each([
  ['OWNER', ['bd:read'], false],
  ['OWNER', ['bd:read', 'bd:redact-finance'], true],
  ['BD', ['bd:read'], true],
] as const)('preserves search content policy for %s %j', async (role, scopes, agentSafe) => {
  const ctx = { userId: 'owner', patId: 'pat', role, scopes: [...scopes] }
  await searchMessagesTool.run({ query: 'pricing' }, ctx)
  await searchFilesTool.run({ query: 'pricing' }, ctx)
  expect(search.messages).toHaveBeenCalledWith(expect.objectContaining({ agentSafe }))
  expect(search.files).toHaveBeenCalledWith(expect.objectContaining({ agentSafe }))
})
