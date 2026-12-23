import { beforeEach, expect, it, vi } from 'vitest'
const db = vi.hoisted(() => ({
  $executeRaw: vi.fn(),
  teamsConnection: { findUnique: vi.fn(), update: vi.fn(), updateMany: vi.fn() },
}))
const refresh = vi.hoisted(() => vi.fn())
vi.mock('../../shared/lib/prisma', () => ({
  prisma: { ...db, $transaction: (run: (tx: unknown) => unknown) => run(db) },
}))
vi.mock('./teams-oauth', () => ({
  requestTeamsTokens: refresh,
  teamsScopes: 'offline_access User.Read Chat.Read',
}))
vi.mock('./teams-config', () => ({
  decryptTeamsToken: (token: string) => token.replace('encrypted:', ''),
  encryptTeamsToken: (token: string) => `encrypted:${token}`,
}))
import { teamsGraph } from './teams-graph'
beforeEach(() => {
  vi.clearAllMocks()
  db.teamsConnection.findUnique.mockResolvedValue({
    encryptedAccessToken: 'encrypted:access',
    encryptedRefreshToken: 'encrypted:refresh',
    expiresAt: new Date(Date.now() + 3600000),
    user: { deletedAt: null, status: 'ACTIVE' },
  })
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ value: [] }) }))
})
it('rejects a cross-resource cursor before loading credentials', async () => {
  await expect(
    teamsGraph('c', '/me/chats', 'https://graph.microsoft.com/v1.0/users/other/chats'),
  ).rejects.toThrow('Invalid Microsoft')
  expect(db.teamsConnection.findUnique).not.toHaveBeenCalled()
  expect(fetch).not.toHaveBeenCalled()
})
it('refreshes expired access and preserves the stored refresh token when Microsoft omits rotation', async () => {
  db.teamsConnection.findUnique.mockResolvedValue({
    encryptedRefreshToken: 'encrypted:refresh',
    expiresAt: new Date(0),
    user: { deletedAt: null, status: 'ACTIVE' },
  })
  refresh.mockResolvedValue({ access_token: 'renewed', expires_in: 3600 })
  await teamsGraph('connection', '/me/chats')
  expect(db.teamsConnection.update.mock.calls[0][0].data.encryptedRefreshToken).toBeUndefined()
  expect(db.teamsConnection.update.mock.calls[0][0].data.encryptedAccessToken).toBe(
    'encrypted:renewed',
  )
  expect(vi.mocked(fetch).mock.calls[0][1]?.headers).toEqual({ Authorization: 'Bearer renewed' })
})
it('does not use credentials after a staff member is deactivated', async () => {
  db.teamsConnection.findUnique.mockResolvedValue({ user: { deletedAt: null, status: 'INACTIVE' } })
  await expect(teamsGraph('connection', '/me/chats')).rejects.toThrow('Connect your Microsoft')
  expect(fetch).not.toHaveBeenCalled()
})
