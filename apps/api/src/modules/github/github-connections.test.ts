import { beforeEach, describe, expect, it, vi } from 'vitest'

const prisma = vi.hoisted(() => ({
  $transaction: vi.fn(),
  githubOAuthState: {
    deleteMany: vi.fn(),
    create: vi.fn(),
    updateMany: vi.fn(),
    findUnique: vi.fn(),
  },
  githubConnection: {
    findUnique: vi.fn(),
    upsert: vi.fn(),
    deleteMany: vi.fn(),
  },
}))
const exchangeGitHubCode = vi.hoisted(() => vi.fn())
const getGitHubUser = vi.hoisted(() => vi.fn())
const syncUserInstallations = vi.hoisted(() => vi.fn())

vi.mock('../../shared/lib/prisma', () => ({ prisma }))
vi.mock('./github-api.client', () => ({ exchangeGitHubCode, getGitHubUser }))
vi.mock('./github-installations.service', () => ({ syncUserInstallations }))
vi.mock('./github.crypto', () => ({
  encryptGitHubToken: (value: string) => `encrypted:${value}`,
}))
vi.mock('./github.config', () => ({
  getGitHubConfig: () => ({
    appSlug: 'agencyos-development',
    clientId: 'client-id',
    callbackUrl: 'http://localhost/callback',
    frontendUrl: 'http://localhost:5173',
  }),
}))

import {
  beginGitHubAuthorization,
  completeGitHubAuthorization,
  completeGitHubInstallation,
  disconnectGitHub,
  GitHubConnectionConflictError,
} from './github-connections.service'

beforeEach(() => {
  vi.clearAllMocks()
  prisma.githubOAuthState.deleteMany.mockResolvedValue({ count: 0 })
  prisma.githubOAuthState.create.mockResolvedValue({})
  prisma.$transaction.mockResolvedValue([])
  syncUserInstallations.mockResolvedValue([{ githubInstallationId: '42', status: 'ACTIVE' }])
})

describe('GitHub user connections', () => {
  it('stores only a SHA-256 state hash with a ten-minute expiry', async () => {
    const before = Date.now()
    const result = await beginGitHubAuthorization('user-1')
    const state = new URL(result.authorizationUrl).searchParams.get('state')
    const data = prisma.githubOAuthState.create.mock.calls[0][0].data

    expect(state).toBeTruthy()
    expect(data.stateHash).toMatch(/^[0-9a-f]{64}$/)
    expect(data.stateHash).not.toBe(state)
    expect(data.expiresAt.getTime()).toBeGreaterThanOrEqual(before + 10 * 60 * 1000)
    expect(prisma.githubOAuthState.deleteMany).toHaveBeenCalledWith({
      where: { userId: 'user-1', consumedAt: null },
    })
  })

  it('consumes state once, encrypts credentials, and preserves a missing refresh token', async () => {
    mockSuccessfulAuthorization()

    await expect(completeGitHubAuthorization('state', 'code')).resolves.toContain(
      'github=connected',
    )
    const update = prisma.githubConnection.upsert.mock.calls[0][0].update
    expect(update.encryptedAccessToken).toBe('encrypted:access-new')
    expect(update.encryptedRefreshToken).toBe('encrypted:refresh-old')
    expect(prisma.githubOAuthState.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ consumedAt: null, expiresAt: { gt: expect.any(Date) } }),
      }),
    )
  })

  it('continues to app installation with a fresh hashed state when none is accessible', async () => {
    mockSuccessfulAuthorization()
    syncUserInstallations.mockResolvedValueOnce([])

    const result = await completeGitHubAuthorization('oauth-state', 'code')
    const url = new URL(result)
    const state = url.searchParams.get('state')
    const data = prisma.githubOAuthState.create.mock.calls.at(-1)?.[0].data

    expect(url.origin + url.pathname).toBe(
      'https://github.com/apps/agencyos-development/installations/new',
    )
    expect(state).toBeTruthy()
    expect(data.stateHash).toMatch(/^[0-9a-f]{64}$/)
    expect(data.stateHash).not.toBe(state)
    expect(data.expiresAt.getTime()).toBeGreaterThan(Date.now() + 9 * 60 * 1000)
  })

  it('continues to installation when every accessible installation is suspended', async () => {
    mockSuccessfulAuthorization()
    syncUserInstallations.mockResolvedValueOnce([
      { githubInstallationId: '42', status: 'SUSPENDED' },
    ])

    await expect(completeGitHubAuthorization('oauth-state', 'code')).resolves.toContain(
      'github.com/apps/agencyos-development/installations/new',
    )
  })

  it('verifies the returned installation through the connected user token', async () => {
    prisma.githubOAuthState.updateMany.mockResolvedValue({ count: 1 })
    prisma.githubOAuthState.findUnique.mockResolvedValue({ userId: 'user-1' })

    await expect(completeGitHubInstallation('install-state', '42')).resolves.toContain(
      'github=connected',
    )
    await expect(completeGitHubInstallation('install-state', '43')).rejects.toThrow(
      'GitHub installation is not accessible',
    )
  })

  it('consumes installation state once', async () => {
    prisma.githubOAuthState.updateMany
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 0 })
    prisma.githubOAuthState.findUnique.mockResolvedValue({ userId: 'user-1' })

    await expect(completeGitHubInstallation('install-state', '42')).resolves.toContain(
      'github=connected',
    )
    await expect(completeGitHubInstallation('install-state', '42')).rejects.toThrow(
      'Invalid or expired GitHub authorization state',
    )
  })

  it('rejects an account already connected to another AgencyOS user', async () => {
    prisma.githubOAuthState.updateMany.mockResolvedValue({ count: 1 })
    prisma.githubOAuthState.findUnique.mockResolvedValue({ userId: 'user-1' })
    prisma.githubConnection.findUnique.mockResolvedValueOnce({ userId: 'user-2' })
    exchangeGitHubCode.mockResolvedValue({ access_token: 'access', token_type: 'bearer' })
    getGitHubUser.mockResolvedValue({ id: 1, login: 'builder', avatar_url: null })

    await expect(completeGitHubAuthorization('state', 'code')).rejects.toBeInstanceOf(
      GitHubConnectionConflictError,
    )
    expect(prisma.githubConnection.upsert).not.toHaveBeenCalled()
  })

  it('disconnects personal identity without touching project mappings', async () => {
    prisma.githubConnection.deleteMany.mockResolvedValue({ count: 1 })
    prisma.githubOAuthState.deleteMany.mockResolvedValue({ count: 0 })
    await disconnectGitHub('user-1')
    expect(prisma.githubConnection.deleteMany).toHaveBeenCalled()
    expect(prisma.githubOAuthState.deleteMany).toHaveBeenCalled()
    expect((prisma as Record<string, unknown>).projectRepository).toBeUndefined()
  })
})

function mockSuccessfulAuthorization() {
  prisma.githubOAuthState.updateMany.mockResolvedValue({ count: 1 })
  prisma.githubOAuthState.findUnique.mockResolvedValue({ userId: 'user-1' })
  prisma.githubConnection.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce({
    encryptedRefreshToken: 'encrypted:refresh-old',
    refreshTokenExpiresAt: new Date('2026-08-01T00:00:00Z'),
  })
  exchangeGitHubCode.mockResolvedValue({
    access_token: 'access-new',
    token_type: 'bearer',
    expires_in: 3600,
  })
  getGitHubUser.mockResolvedValue({ id: 9001, login: 'builder', avatar_url: null })
  prisma.githubConnection.upsert.mockResolvedValue({})
}
