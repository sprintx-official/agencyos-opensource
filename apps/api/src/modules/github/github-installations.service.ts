import type { GithubInstallation } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'
import {
  listUserInstallations,
  refreshGitHubUserToken,
  type GitHubOAuthTokenResponse,
} from './github-api.client'
import { decryptGitHubToken, encryptGitHubToken } from './github.crypto'

const refreshWindowMs = 5 * 60 * 1000

export async function getUsableGitHubUserToken(userId: string): Promise<string> {
  const connection = await prisma.githubConnection.findUnique({ where: { userId } })
  if (!connection || connection.status === 'REVOKED') {
    throw new Error('GITHUB_NOT_CONNECTED')
  }

  const mustRefresh =
    connection.accessTokenExpiresAt !== null &&
    connection.accessTokenExpiresAt.getTime() <= Date.now() + refreshWindowMs
  if (!mustRefresh) return decryptGitHubToken(connection.encryptedAccessToken)
  if (!connection.encryptedRefreshToken) {
    await prisma.githubConnection.update({
      where: { id: connection.id },
      data: { status: 'EXPIRED' },
    })
    throw new Error('GITHUB_NOT_CONNECTED')
  }

  try {
    const refreshed = await refreshGitHubUserToken(
      decryptGitHubToken(connection.encryptedRefreshToken),
    )
    await persistRefreshedToken(connection.id, connection.encryptedRefreshToken, refreshed)
    return refreshed.access_token
  } catch (error) {
    await prisma.githubConnection.update({
      where: { id: connection.id },
      data: { status: 'EXPIRED' },
    })
    throw error
  }
}

export async function syncUserInstallations(userId: string): Promise<GithubInstallation[]> {
  const token = await getUsableGitHubUserToken(userId)
  const response = await listUserInstallations(token)
  const installations: GithubInstallation[] = []

  for (const installation of response.installations) {
    const status = installation.suspended_at ? 'SUSPENDED' : 'ACTIVE'
    installations.push(
      await prisma.githubInstallation.upsert({
        where: { githubInstallationId: String(installation.id) },
        create: {
          githubInstallationId: String(installation.id),
          accountId: String(installation.account.id),
          accountLogin: installation.account.login,
          accountType: installation.account.type,
          status,
        },
        update: {
          accountId: String(installation.account.id),
          accountLogin: installation.account.login,
          accountType: installation.account.type,
          status,
        },
      }),
    )
  }
  return installations
}

async function persistRefreshedToken(
  connectionId: string,
  previousEncryptedRefreshToken: string,
  token: GitHubOAuthTokenResponse,
) {
  const now = Date.now()
  await prisma.githubConnection.update({
    where: { id: connectionId },
    data: {
      encryptedAccessToken: encryptGitHubToken(token.access_token),
      encryptedRefreshToken: token.refresh_token
        ? encryptGitHubToken(token.refresh_token)
        : previousEncryptedRefreshToken,
      accessTokenExpiresAt: token.expires_in ? new Date(now + token.expires_in * 1000) : null,
      refreshTokenExpiresAt: token.refresh_token_expires_in
        ? new Date(now + token.refresh_token_expires_in * 1000)
        : undefined,
      status: 'CONNECTED',
      lastVerifiedAt: new Date(now),
    },
  })
}
