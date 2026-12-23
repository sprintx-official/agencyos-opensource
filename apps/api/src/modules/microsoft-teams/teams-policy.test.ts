import { describe, expect, it } from 'vitest'
import { teamsText, safeTeamsUrl, graphPageUrl, destinationScope } from './teams-policy'

describe('Teams import boundaries', () => {
  it('stores readable text without executable HTML', () => {
    expect(
      teamsText('<p>Hello &amp; welcome</p><script>secret()</script><p>Next<br>line</p>'),
    ).toBe('Hello & welcome\nNext\nline')
  })
  it('accepts Teams links only on exact trusted hosts', () => {
    expect(safeTeamsUrl('https://teams.microsoft.com/l/chat/abc')).toContain('/l/chat/abc')
    expect(safeTeamsUrl('https://teams.microsoft.com.evil.test/x')).toBeNull()
    expect(safeTeamsUrl('javascript:alert(1)')).toBeNull()
  })
  it('keeps provider continuations on the requested resource', () => {
    expect(
      graphPageUrl('https://graph.microsoft.com/v1.0/me/chats?$skiptoken=a', '/me/chats'),
    ).toContain('skiptoken')
    for (const url of [
      'https://evil.test/v1.0/me/chats',
      'https://graph.microsoft.com/v1.0/users/other/chats',
      'https://x@graph.microsoft.com/v1.0/me/chats',
    ]) {
      expect(() => graphPageUrl(url, '/me/chats')).toThrow()
    }
  })
  it('accepts equivalent encoded and unencoded chat IDs in Microsoft continuations', () => {
    const url =
      'https://graph.microsoft.com/v1.0/chats/19:client@thread.v2/messages?$skiptoken=next'
    expect(graphPageUrl(url, '/chats/19%3Aclient%40thread.v2/messages')).toBe(url)
    expect(() =>
      graphPageUrl(
        'https://graph.microsoft.com/v1.0/chats/other/messages',
        '/chats/19%3Aclient%40thread.v2/messages',
      ),
    ).toThrow()
  })
  it('blocks client roles even with a destination ID', () => {
    expect(() => destinationScope({ userId: 'u', role: 'CLIENT' }, { accountId: 'a' })).toThrow()
  })
  it('requires exactly one destination', () => {
    expect(() => destinationScope({ userId: 'u', role: 'OWNER' }, {})).toThrow()
    expect(() =>
      destinationScope({ userId: 'u', role: 'OWNER' }, { accountId: 'a', projectId: 'p' }),
    ).toThrow()
  })
  it('includes project chats in the current parent account and checks project access', () => {
    const where = destinationScope({ userId: 'u', role: 'BUILDER' }, { accountId: 'a' })
    expect(JSON.stringify(where)).toContain('project')
    expect(JSON.stringify(where)).toContain('members')
    expect(JSON.stringify(where)).toContain('deletedAt')
  })
})
