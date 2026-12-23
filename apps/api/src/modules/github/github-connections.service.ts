import { createHash, randomBytes } from 'node:crypto'
import type { GitHubConnectionView } from '@agencyos/types'
import { prisma } from '../../shared/lib/prisma'
import { exchangeGitHubCode, getGitHubUser } from './github-api.client'
import { getGitHubConfig } from './github.config'
import { encryptGitHubToken } from './github.crypto'
import { syncUserInstallations } from './github-installations.service'

const authorizationUrl = 'https://github.com/login/oauth/authorize'
const stateLifetimeMs = 10 * 60 * 1000

export class GitHubConnectionConflictError extends Error {}

export async function beginGitHubAuthorization(
  userId: string,
): Promise<{ authorizationUrl: string }> {
  const config = requireGitHubConfig()
  const state = await issueState(userId)

  const url = new URL(authorizationUrl)
  url.searchParams.set('client_id', config.clientId)
  url.searchParams.set('redirect_uri', config.callbackUrl)
  url.searchParams.set('state', state)
  return { authorizationUrl: url.toString() }
}

export async function completeGitHubAuthorization(state: string, code: string): Promise<string> {
  const config = requireGitHubConfig()
  const now = new Date()
  const userId = await consumeState(state)
  const oauth = await exchangeGitHubCode(code)
  const githubUser = await getGitHubUser(oauth.access_token)
  const githubUserId = String(githubUser.id)

  const duplicate = await prisma.githubConnection.findUnique({
    where: { githubUserId },
    select: { userId: true },
  })
  if (duplicate && duplicate.userId !== userId) {
    throw new GitHubConnectionConflictError('GitHub account is connected to another user')
  }

  const existing = await prisma.githubConnection.findUnique({
    where: { userId },
    select: { encryptedRefreshToken: true, refreshTokenExpiresAt: true },
  })
  const accessTokenExpiresAt = expiresAt(now, oauth.expires_in)
  const encryptedRefreshToken = oauth.refresh_token
    ? encryptGitHubToken(oauth.refresh_token)
    : existing?.encryptedRefreshToken
  const refreshTokenExpiresAt = oauth.refresh_token
    ? expiresAt(now, oauth.refresh_token_expires_in)
    : existing?.refreshTokenExpiresAt

  await prisma.githubConnection.upsert({
    where: { userId },
    create: {
      userId,
      githubUserId,
      login: githubUser.login,
      avatarUrl: githubUser.avatar_url,
      encryptedAccessToken: encryptGitHubToken(oauth.access_token),
      encryptedRefreshToken,
      accessTokenExpiresAt,
      refreshTokenExpiresAt,
      status: 'CONNECTED',
      lastVerifiedAt: now,
    },
    update: {
      githubUserId,
      login: githubUser.login,
      avatarUrl: githubUser.avatar_url,
      encryptedAccessToken: encryptGitHubToken(oauth.access_token),
      encryptedRefreshToken,
      accessTokenExpiresAt,
      refreshTokenExpiresAt,
      status: 'CONNECTED',
      lastVerifiedAt: now,
    },
  })

  const installations = await syncUserInstallations(userId)
  if (installations.some((installation) => installation.status === 'ACTIVE')) {
    return callbackUrl(config.frontendUrl, 'connected')
  }
  return beginGitHubInstallation(userId)
}

export async function completeGitHubInstallation(
  state: string,
  installationId: string,
): Promise<string> {
  const config = requireGitHubConfig()
  const userId = await consumeState(state)
  const installations = await syncUserInstallations(userId)
  const verified = installations.some(
    (installation) =>
      installation.githubInstallationId === installationId && installation.status === 'ACTIVE',
  )
  if (!verified) throw new Error('GitHub installation is not accessible')
  return callbackUrl(config.frontendUrl, 'connected')
}

export async function getGitHubConnection(userId: string): Promise<GitHubConnectionView | null> {
  const connection = await prisma.githubConnection.findUnique({
    where: { userId },
    select: {
      id: true,
      githubUserId: true,
      login: true,
      avatarUrl: true,
      status: true,
      lastVerifiedAt: true,
    },
  })
  if (!connection) return null
  return {
    ...connection,
    lastVerifiedAt: connection.lastVerifiedAt?.toISOString() ?? null,
  }
}

export async function disconnectGitHub(userId: string): Promise<void> {
  await prisma.githubConnection.deleteMany({ where: { userId } })
  await prisma.githubOAuthState.deleteMany({ where: { userId } })
}

function hashState(state: string): string {
  return createHash('sha256').update(state).digest('hex')
}

async function beginGitHubInstallation(userId: string): Promise<string> {
  const config = requireGitHubConfig()
  const url = new URL(`https://github.com/apps/${config.appSlug}/installations/new`)
  url.searchParams.set('state', await issueState(userId))
  return url.toString()
}

async function issueState(userId: string): Promise<string> {
  const state = randomBytes(32).toString('base64url')
  const now = new Date()
  await prisma.$transaction([
    prisma.githubOAuthState.deleteMany({
      where: { userId, consumedAt: null },
    }),
    prisma.githubOAuthState.create({
      data: {
        userId,
        stateHash: hashState(state),
        expiresAt: new Date(now.getTime() + stateLifetimeMs),
      },
    }),
  ])
  return state
}

async function consumeState(state: string): Promise<string> {
  const stateHash = hashState(state)
  const consumed = await prisma.githubOAuthState.updateMany({
    where: {
      stateHash,
      consumedAt: null,
      expiresAt: { gt: new Date() },
    },
    data: { consumedAt: new Date() },
  })
  if (consumed.count !== 1) throw new Error('Invalid or expired GitHub authorization state')

  const stored = await prisma.githubOAuthState.findUnique({
    where: { stateHash },
    select: { userId: true },
  })
  if (!stored) throw new Error('GitHub authorization state not found')
  return stored.userId
}

function callbackUrl(frontendUrl: string, result: 'connected'): string {
  return `${frontendUrl}/settings?github=${result}`
}

function expiresAt(now: Date, seconds?: number): Date | null {
  return seconds ? new Date(now.getTime() + seconds * 1000) : null
}

function requireGitHubConfig() {
  const config = getGitHubConfig()
  if (!config) throw new Error('GitHub integration is disabled')
  return config
}
