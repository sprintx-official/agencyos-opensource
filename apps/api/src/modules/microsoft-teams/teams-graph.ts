import type { Prisma } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'
import { decryptTeamsToken, encryptTeamsToken } from './teams-config'
import { requestTeamsTokens, teamsScopes } from './teams-oauth'
import { graphPageUrl, TeamsError } from './teams-policy'

export interface GraphTeamsChat {
  id: string
  topic?: string | null
  chatType: string
  webUrl?: string
  members?: { userId?: string; displayName?: string }[]
}
export interface GraphTeamsMessage {
  id: string
  body?: { contentType: string; content: string }
  from?: { user?: { displayName?: string }; application?: { displayName?: string } }
  createdDateTime: string
  deletedDateTime?: string | null
  attachments?: unknown[]
}
export interface GraphPage<T> {
  value: T[]
  '@odata.nextLink'?: string
}
async function accessToken(connectionId: string) {
  return prisma.$transaction(
    async (tx: Prisma.TransactionClient) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`teams-token:${connectionId}`}, 0))`
      const connection = await tx.teamsConnection.findUnique({
        where: { id: connectionId },
        include: { user: { select: { deletedAt: true, status: true } } },
      })
      if (!connection || connection.user.deletedAt || connection.user.status !== 'ACTIVE')
        throw new TeamsError('Connect your Microsoft account', 401)
      if (connection.expiresAt.getTime() > Date.now() + 60000)
        return decryptTeamsToken(connection.encryptedAccessToken)
      const tokens = await requestTeamsTokens({
        grant_type: 'refresh_token',
        refresh_token: decryptTeamsToken(connection.encryptedRefreshToken),
        scope: teamsScopes,
      })
      await tx.teamsConnection.update({
        where: { id: connectionId },
        data: {
          encryptedAccessToken: encryptTeamsToken(tokens.access_token),
          ...(tokens.refresh_token
            ? { encryptedRefreshToken: encryptTeamsToken(tokens.refresh_token) }
            : {}),
          expiresAt: new Date(Date.now() + tokens.expires_in * 1000),
          error: null,
        },
      })
      return tokens.access_token
    },
    { maxWait: 10000, timeout: 30000 },
  ) as Promise<string>
}
export async function teamsGraph<T>(
  connectionId: string,
  resource: string,
  cursor?: string,
): Promise<T> {
  const url = cursor
    ? graphPageUrl(cursor, resource.split('?')[0])
    : graphPageUrl(`https://graph.microsoft.com/v1.0${resource}`, resource.split('?')[0])
  const token = await accessToken(connectionId)
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
    redirect: 'error',
    signal: AbortSignal.timeout(20000),
  })
  if (!response.ok) {
    if (response.status === 401) {
      await prisma.teamsConnection.updateMany({
        where: { id: connectionId },
        data: { expiresAt: new Date(0), error: 'Reconnect your Microsoft account' },
      })
    }
    throw new TeamsError(
      response.status === 429
        ? 'Microsoft is busy; sync will retry later'
        : 'Microsoft chat access failed; check membership or reconnect',
      response.status === 429 || response.status >= 500 ? 503 : response.status,
    )
  }
  return response.json() as Promise<T>
}
