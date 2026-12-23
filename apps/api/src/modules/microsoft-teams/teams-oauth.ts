import type { Prisma } from '@prisma/client'
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import { prisma } from '../../shared/lib/prisma'
import { TeamsError, requireStaff } from './teams-policy'
import { requireTeamsConfig, encryptTeamsToken } from './teams-config'

export const teamsScopes = 'offline_access User.Read Chat.Read'
const hash = (value: string) => createHash('sha256').update(value).digest('hex')
interface TeamsTokens {
  access_token: string
  refresh_token?: string
  expires_in: number
  scope: string
}
export async function requestTeamsTokens(parameters: Record<string, string>): Promise<TeamsTokens> {
  const config = requireTeamsConfig()
  const response = await fetch(
    `https://login.microsoftonline.com/${config.tenant}/oauth2/v2.0/token`,
    {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(20000),
      body: new URLSearchParams({
        client_id: config.clientId,
        client_secret: config.clientSecret,
        ...parameters,
      }),
    },
  )
  if (!response.ok)
    throw new TeamsError(
      'Microsoft connection needs reconnecting or consent',
      response.status === 429 || response.status >= 500 ? 503 : 401,
    )
  const tokens = (await response.json()) as TeamsTokens
  if (
    !tokens.access_token ||
    !Number.isFinite(tokens.expires_in) ||
    tokens.expires_in <= 0 ||
    !tokens.scope
      ?.split(' ')
      .some((scope) => /^(https:\/\/graph.microsoft.com\/)?Chat.Read$/i.test(scope))
  )
    throw new TeamsError('Microsoft did not grant Teams read access', 403)
  return tokens
}
export async function beginTeamsAuthorization(userId: string) {
  const config = requireTeamsConfig()
  const state = randomBytes(32).toString('base64url')
  const verifier = randomBytes(48).toString('base64url')
  await prisma.teamsOAuthState.deleteMany({
    where: { OR: [{ userId }, { expiresAt: { lt: new Date() } }] },
  })
  await prisma.teamsOAuthState.create({
    data: {
      id: hash(state),
      userId,
      verifier,
      expiresAt: new Date(Date.now() + 600000),
    },
  })
  const url = new URL(`https://login.microsoftonline.com/${config.tenant}/oauth2/v2.0/authorize`)
  url.search = new URLSearchParams({
    client_id: config.clientId,
    response_type: 'code',
    redirect_uri: config.callback,
    response_mode: 'query',
    scope: teamsScopes,
    state,
    prompt: 'select_account',
    code_challenge: createHash('sha256').update(verifier).digest('base64url'),
    code_challenge_method: 'S256',
  }).toString()
  return { authorizationUrl: url.href }
}
export async function completeTeamsAuthorization(
  state: string,
  code: string,
  browserState?: string,
) {
  if (!browserState || !timingSafeEqual(Buffer.from(hash(state)), Buffer.from(hash(browserState))))
    throw new TeamsError('Teams authorization must finish in the browser where it started')
  const config = requireTeamsConfig()
  const claimed = await prisma.teamsOAuthState.updateMany({
    where: { id: hash(state), claimed: false, expiresAt: { gt: new Date() } },
    data: { claimed: true },
  })
  if (!claimed.count) throw new TeamsError('Invalid or expired Teams authorization')
  const saved = await prisma.teamsOAuthState.findUnique({ where: { id: hash(state) } })
  if (!saved) throw new TeamsError('Teams authorization was cancelled')
  const user = await prisma.user.findFirst({
    where: { id: saved.userId, deletedAt: null, status: 'ACTIVE' },
    select: { role: true },
  })
  if (!user) throw new TeamsError('Staff account is unavailable', 403)
  requireStaff({ userId: saved.userId, role: user.role })
  const tokens = await requestTeamsTokens({
    grant_type: 'authorization_code',
    code,
    redirect_uri: config.callback,
    code_verifier: saved.verifier,
    scope: teamsScopes,
  })
  if (!tokens.refresh_token) throw new TeamsError('Microsoft did not grant background access', 403)
  const response = await fetch('https://graph.microsoft.com/v1.0/me?$select=id,displayName', {
    headers: { Authorization: `Bearer ${tokens.access_token}` },
    redirect: 'error',
    signal: AbortSignal.timeout(20000),
  })
  if (!response.ok) throw new TeamsError('Could not verify Microsoft account', 502)
  const me = (await response.json()) as { id: string; displayName?: string }
  if (!me.id) throw new TeamsError('Could not verify Microsoft account', 502)
  const data = {
    microsoftUserId: me.id,
    displayName: (me.displayName || 'Microsoft account').slice(0, 300),
    encryptedAccessToken: encryptTeamsToken(tokens.access_token),
    encryptedRefreshToken: encryptTeamsToken(tokens.refresh_token),
    expiresAt: new Date(Date.now() + tokens.expires_in * 1000),
    error: null,
  }
  await prisma.$transaction(
    async (tx: Prisma.TransactionClient) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`teams-authorization:${saved.userId}`}, 0))`
      const pending = await tx.teamsOAuthState.findUnique({ where: { id: hash(state) } })
      if (!pending || pending.expiresAt < new Date())
        throw new TeamsError('Teams authorization was cancelled')
      const activeUser = await tx.user.findFirst({
        where: { id: saved.userId, deletedAt: null, status: 'ACTIVE' },
        select: { role: true },
      })
      if (!activeUser) throw new TeamsError('Staff account is unavailable', 403)
      requireStaff({ userId: saved.userId, role: activeUser.role })
      const existing = await tx.teamsConnection.findUnique({ where: { userId: saved.userId } })
      if (existing && existing.microsoftUserId !== me.id)
        throw new TeamsError('Disconnect before switching Microsoft accounts')
      if (existing)
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`teams-token:${existing.id}`}, 0))`
      await tx.teamsConnection.upsert({
        where: { userId: saved.userId },
        create: { userId: saved.userId, ...data },
        update: data,
      })
      await tx.teamsOAuthState.delete({ where: { id: hash(state) } })
    },
    { maxWait: 10000, timeout: 30000 },
  )
  return `${config.frontend}/settings?teams=connected`
}
