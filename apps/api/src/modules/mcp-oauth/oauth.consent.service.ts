import jwt from 'jsonwebtoken'
import { prisma } from '../../shared/lib/prisma'
import { logger } from '../../shared/lib/logger'
import { badRequest } from '../../shared/lib/http-error'
import { generateOpaqueToken } from './oauth.tokens'

const AUTH_CODE_TTL_SECONDS = 60 * 10
const AUTH_REQUEST_TTL_SECONDS = 60 * 10

function jwtSecret(): string {
  const s = process.env.JWT_SECRET
  if (!s) throw new Error('JWT_SECRET not set')
  return s
}

export interface PendingAuthRequest {
  clientId: string
  redirectUri: string
  scopes: string[]
  codeChallenge: string
  codeChallengeMethod: string
  state?: string
  resource?: string
}

const CONSENT_AUDIENCE = 'mcp-oauth-consent'

export function signPendingAuthRequest(req: PendingAuthRequest): string {
  return jwt.sign({ ...req, kind: 'mcp_oauth_auth_request' }, jwtSecret(), {
    expiresIn: AUTH_REQUEST_TTL_SECONDS,
    audience: CONSENT_AUDIENCE,
  })
}

function verifyPendingAuthRequest(token: string): PendingAuthRequest | null {
  try {
    const decoded = jwt.verify(token, jwtSecret(), { audience: CONSENT_AUDIENCE }) as Record<
      string,
      unknown
    > & {
      kind?: string
    }
    if (decoded.kind !== 'mcp_oauth_auth_request') return null
    return {
      clientId: String(decoded.clientId),
      redirectUri: String(decoded.redirectUri),
      scopes: Array.isArray(decoded.scopes) ? (decoded.scopes as string[]) : [],
      codeChallenge: String(decoded.codeChallenge),
      codeChallengeMethod: String(decoded.codeChallengeMethod),
      state: typeof decoded.state === 'string' ? decoded.state : undefined,
      resource: typeof decoded.resource === 'string' ? decoded.resource : undefined,
    }
  } catch {
    return null
  }
}

export async function loadAuthRequestForConsent(arToken: string): Promise<{
  clientId: string
  clientName: string
  scopes: string[]
} | null> {
  const ar = verifyPendingAuthRequest(arToken)
  if (!ar) return null
  const client = await prisma.oAuthClient.findUnique({
    where: { clientId: ar.clientId },
    select: { clientName: true },
  })
  if (!client) return null
  return {
    clientId: ar.clientId,
    clientName: client.clientName,
    scopes: ar.scopes,
  }
}

export async function consentDecision(args: {
  arToken: string
  approve: boolean
  userId: string
}): Promise<{ redirectTo: string }> {
  const ar = verifyPendingAuthRequest(args.arToken)
  if (!ar) {
    throw badRequest('INVALID_REQUEST', 'Auth request expired or invalid')
  }

  if (!args.approve) {
    const url = new URL(ar.redirectUri)
    url.searchParams.set('error', 'access_denied')
    if (ar.state) url.searchParams.set('state', ar.state)
    return { redirectTo: url.toString() }
  }

  const client = await prisma.oAuthClient.findUnique({
    where: { clientId: ar.clientId },
    select: { redirectUris: true },
  })
  if (!client) {
    throw badRequest('INVALID_REQUEST', 'Client no longer exists')
  }
  if (!client.redirectUris.includes(ar.redirectUri)) {
    throw badRequest('INVALID_REQUEST', 'Redirect URI not registered for client')
  }

  const code = generateOpaqueToken()
  const expiresAt = new Date(Date.now() + AUTH_CODE_TTL_SECONDS * 1000)
  await prisma.oAuthAuthorizationCode.create({
    data: {
      code,
      clientId: ar.clientId,
      userId: args.userId,
      scopes: ar.scopes,
      redirectUri: ar.redirectUri,
      codeChallenge: ar.codeChallenge,
      codeChallengeMethod: ar.codeChallengeMethod,
      expiresAt,
    },
  })

  const url = new URL(ar.redirectUri)
  url.searchParams.set('code', code)
  if (ar.state) url.searchParams.set('state', ar.state)

  logger.info(
    { clientId: ar.clientId, userId: args.userId, scopes: ar.scopes },
    'oauth authorization code issued',
  )

  return { redirectTo: url.toString() }
}
