import crypto from 'node:crypto'
import { Prisma } from '@prisma/client'
import type { OAuthTokens } from '@modelcontextprotocol/sdk/shared/auth.js'
import { prisma } from '../../shared/lib/prisma'
import { logger } from '../../shared/lib/logger'

const ACCESS_TOKEN_TTL_SECONDS = 60 * 60
const REFRESH_TOKEN_TTL_SECONDS = 60 * 60 * 24 * 30
const TOKEN_BYTES = 32
const TOKEN_TYPE_BEARER = 'Bearer'

export function generateOpaqueToken(): string {
  return crypto.randomBytes(TOKEN_BYTES).toString('base64url')
}

export function sha256(s: string): string {
  return crypto.createHash('sha256').update(s).digest('hex')
}

export async function issueTokenPair(
  tx: Prisma.TransactionClient,
  args: { clientId: string; userId: string; scopes: string[] },
): Promise<OAuthTokens> {
  const accessToken = generateOpaqueToken()
  const refreshToken = generateOpaqueToken()
  const accessExpiresAt = new Date(Date.now() + ACCESS_TOKEN_TTL_SECONDS * 1000)
  const refreshExpiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_SECONDS * 1000)

  const refreshRow = await tx.oAuthRefreshToken.create({
    data: {
      tokenHash: sha256(refreshToken),
      clientId: args.clientId,
      userId: args.userId,
      scopes: args.scopes,
      expiresAt: refreshExpiresAt,
    },
  })
  await tx.oAuthAccessToken.create({
    data: {
      tokenHash: sha256(accessToken),
      clientId: args.clientId,
      userId: args.userId,
      scopes: args.scopes,
      expiresAt: accessExpiresAt,
      refreshTokenId: refreshRow.id,
    },
  })

  return {
    access_token: accessToken,
    token_type: TOKEN_TYPE_BEARER,
    expires_in: ACCESS_TOKEN_TTL_SECONDS,
    refresh_token: refreshToken,
    scope: args.scopes.join(' '),
  }
}

export interface VerifiedOAuthToken {
  token: string
  clientId: string
  scopes: string[]
  expiresAt: number
  userId: string
  role: string
}

export async function verifyOAuthAccessToken(token: string): Promise<VerifiedOAuthToken | null> {
  const tokenHash = sha256(token)
  const row = await prisma.oAuthAccessToken.findUnique({
    where: { tokenHash },
    include: { user: { select: { id: true, role: true, status: true, deletedAt: true } } },
  })
  if (!row) return null
  if (row.revokedAt) return null
  if (row.expiresAt.getTime() < Date.now()) return null
  // include() bypasses the soft-delete extension, so deactivated/offboarded
  // and soft-deleted users must be rejected explicitly here.
  if (!row.user || row.user.status !== 'ACTIVE' || row.user.deletedAt !== null) return null

  return {
    token,
    clientId: row.clientId,
    scopes: row.scopes,
    expiresAt: Math.floor(row.expiresAt.getTime() / 1000),
    userId: row.user.id,
    role: row.user.role,
  }
}

// Called when a user is deactivated/offboarded so their MCP connectors lose
// access immediately, instead of waiting for tokens to expire naturally.
export async function revokeOAuthTokensForUser(userId: string): Promise<void> {
  const now = new Date()
  const [accessResult, refreshResult] = await prisma.$transaction([
    prisma.oAuthAccessToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: now },
    }),
    prisma.oAuthRefreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: now },
    }),
  ])
  logger.info(
    { userId, revokedAccessTokens: accessResult.count, revokedRefreshTokens: refreshResult.count },
    'revoked OAuth tokens for deactivated/offboarded user',
  )
}
