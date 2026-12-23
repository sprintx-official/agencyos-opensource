import { beforeEach, describe, expect, it, vi } from 'vitest'
const db = vi.hoisted(() => ({
  teamsOAuthState: {
    deleteMany: vi.fn(),
    create: vi.fn(),
    delete: vi.fn(),
    updateMany: vi.fn(),
    findUnique: vi.fn(),
  },
  user: { findFirst: vi.fn() },
  teamsConnection: { upsert: vi.fn(), findUnique: vi.fn() },
  $executeRaw: vi.fn(),
}))
vi.mock('../../shared/lib/prisma', () => ({
  prisma: { ...db, $transaction: (run: (tx: unknown) => unknown) => run(db) },
}))
import { beginTeamsAuthorization, completeTeamsAuthorization } from './teams-oauth'
import { encryptTeamsToken, decryptTeamsToken } from './teams-config'

beforeEach(() => {
  vi.stubEnv('MICROSOFT_TENANT_ID', 'acme')
  vi.stubEnv('MICROSOFT_CLIENT_ID', 'client')
  vi.stubEnv('MICROSOFT_CLIENT_SECRET', 'secret')
  vi.stubEnv('TEAMS_TOKEN_STORE_KEY', 'a-key-long-enough-to-protect-tokens-1234')
  vi.stubEnv('TEAMS_CALLBACK_URL', 'https://api.test/api/v1/teams/callback')
  vi.stubEnv('FRONTEND_URL', 'https://os.test')
  vi.clearAllMocks()
  db.teamsOAuthState.updateMany.mockResolvedValue({ count: 0 })
})
describe('Teams OAuth', () => {
  it('encrypts tokens with randomized authenticated ciphertext', () => {
    const first = encryptTeamsToken('refresh-secret')
    expect(first).not.toContain('refresh-secret')
    expect(first).not.toBe(encryptTeamsToken('refresh-secret'))
    expect(decryptTeamsToken(first)).toBe('refresh-secret')
    expect(() => decryptTeamsToken(first.slice(0, -4) + 'aaaa')).toThrow()
  })
  it('binds a PKCE challenge and single-use state to the employee', async () => {
    const result = await beginTeamsAuthorization('employee')
    const url = new URL(result.authorizationUrl)
    expect(url.searchParams.get('scope')).toBe('offline_access User.Read Chat.Read')
    expect(url.searchParams.get('code_challenge_method')).toBe('S256')
    expect(db.teamsOAuthState.create.mock.calls[0][0].data.userId).toBe('employee')
    expect(db.teamsOAuthState.create.mock.calls[0][0].data.id).not.toBe(
      url.searchParams.get('state'),
    )
  })
  it('rejects replayed state before exchanging any tokens', async () => {
    db.teamsOAuthState.delete.mockRejectedValue(new Error('Missing'))
    const fetch = vi.fn()
    vi.stubGlobal('fetch', fetch)
    await expect(completeTeamsAuthorization('state', 'code', 'state')).rejects.toThrow('expired')
    expect(fetch).not.toHaveBeenCalled()
  })
  it('rejects expired state', async () => {
    db.teamsOAuthState.updateMany.mockResolvedValue({ count: 0 })
    await expect(completeTeamsAuthorization('old', 'code', 'old')).rejects.toThrow('expired')
  })
})

it('does not recreate credentials when disconnect cancels an in-flight callback', async () => {
  const state = {
    id: 'hashed',
    userId: 'u',
    verifier: 'pkce',
    expiresAt: new Date(Date.now() + 60000),
  }
  db.teamsOAuthState.updateMany.mockResolvedValue({ count: 1 })
  db.teamsOAuthState.delete.mockResolvedValue(state)
  db.teamsOAuthState.findUnique.mockResolvedValueOnce(state).mockResolvedValue(null)
  db.user.findFirst.mockResolvedValue({ role: 'BD' })
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          access_token: 'access',
          refresh_token: 'refresh',
          expires_in: 3600,
          scope: 'Chat.Read User.Read',
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ id: 'microsoft', displayName: 'Staff' }),
      }),
  )
  await expect(completeTeamsAuthorization('state', 'code', 'state')).rejects.toThrow('cancelled')
  expect(db.teamsConnection.upsert).not.toHaveBeenCalled()
})

it('rejects an authorization callback opened in a different browser', async () => {
  await expect(
    completeTeamsAuthorization('attacker-state', 'code', 'victim-state'),
  ).rejects.toThrow('browser')
  expect(db.teamsOAuthState.updateMany).not.toHaveBeenCalled()
})
