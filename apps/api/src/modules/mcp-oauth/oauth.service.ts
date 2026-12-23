import type { Response } from 'express'
import { Prisma } from '@prisma/client'
import type {
  OAuthClientInformationFull,
  OAuthTokens,
  OAuthTokenRevocationRequest,
} from '@modelcontextprotocol/sdk/shared/auth.js'
import type {
  OAuthServerProvider,
  AuthorizationParams,
} from '@modelcontextprotocol/sdk/server/auth/provider.js'
import type { OAuthRegisteredClientsStore } from '@modelcontextprotocol/sdk/server/auth/clients.js'
import type { AuthInfo } from '@modelcontextprotocol/sdk/server/auth/types.js'
import { prisma } from '../../shared/lib/prisma'
import { signPendingAuthRequest } from './oauth.consent.service'
import {
  sha256,
  issueTokenPair,
  verifyOAuthAccessToken,
  revokeOAuthTokensForUser,
} from './oauth.tokens'
import { clientsStore, SUPPORTED_SCOPES } from './oauth.client-store'

export { verifyOAuthAccessToken, revokeOAuthTokensForUser }

const FRONTEND_URL = process.env.FRONTEND_URL ?? ''

class AgencyOSOAuthProvider implements OAuthServerProvider {
  get clientsStore(): OAuthRegisteredClientsStore {
    return clientsStore
  }

  // Auth state lives in the web app (localStorage token, SameSite=Strict refresh cookie), so always bounce to its consent page.
  async authorize(
    client: OAuthClientInformationFull,
    params: AuthorizationParams,
    res: Response,
  ): Promise<void> {
    const registered =
      (
        await prisma.oAuthClient.findUnique({
          where: { clientId: client.client_id },
          select: { scopes: true },
        })
      )?.scopes ?? []
    const requestedScopes = params.scopes && params.scopes.length > 0 ? params.scopes : registered
    const finalScopes = requestedScopes.filter(
      (s: string) => SUPPORTED_SCOPES.has(s) && registered.includes(s),
    )
    if (finalScopes.length === 0) {
      const url = new URL(params.redirectUri)
      url.searchParams.set('error', 'invalid_scope')
      if (params.state) url.searchParams.set('state', params.state)
      res.redirect(url.toString())
      return
    }

    // The user is bound at decision time, not here: we can't know who they are until they reach the consent page.
    const ar = signPendingAuthRequest({
      clientId: client.client_id,
      redirectUri: params.redirectUri,
      scopes: finalScopes,
      codeChallenge: params.codeChallenge,
      codeChallengeMethod: 'S256',
      state: params.state,
      resource: params.resource?.toString(),
    })
    res.redirect(`${FRONTEND_URL}/oauth/consent?ar=${encodeURIComponent(ar)}`)
  }

  async challengeForAuthorizationCode(
    _client: OAuthClientInformationFull,
    authorizationCode: string,
  ): Promise<string> {
    const row = await prisma.oAuthAuthorizationCode.findUnique({
      where: { code: authorizationCode },
      select: { codeChallenge: true },
    })
    if (!row) throw new Error('invalid_grant: authorization code not found')
    return row.codeChallenge
  }

  async exchangeAuthorizationCode(
    client: OAuthClientInformationFull,
    authorizationCode: string,
    _codeVerifier?: string,
    redirectUri?: string,
    _resource?: URL,
  ): Promise<OAuthTokens> {
    const code = await prisma.oAuthAuthorizationCode.findUnique({
      where: { code: authorizationCode },
    })
    if (!code) throw new Error('invalid_grant: authorization code not found')
    if (code.consumedAt) throw new Error('invalid_grant: authorization code already used')
    if (code.expiresAt.getTime() < Date.now())
      throw new Error('invalid_grant: authorization code expired')
    if (code.clientId !== client.client_id) throw new Error('invalid_grant: client mismatch')
    if (redirectUri && code.redirectUri !== redirectUri)
      throw new Error('invalid_grant: redirect_uri mismatch')

    return prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const upd = await tx.oAuthAuthorizationCode.updateMany({
        where: { code: authorizationCode, consumedAt: null },
        data: { consumedAt: new Date() },
      })
      if (upd.count !== 1) {
        throw new Error('invalid_grant: authorization code already used')
      }

      return issueTokenPair(tx, {
        clientId: client.client_id,
        userId: code.userId,
        scopes: code.scopes,
      })
    })
  }

  async exchangeRefreshToken(
    client: OAuthClientInformationFull,
    refreshToken: string,
    requestedScopes?: string[],
    _resource?: URL,
  ): Promise<OAuthTokens> {
    const tokenHash = sha256(refreshToken)
    const row = await prisma.oAuthRefreshToken.findUnique({
      where: { tokenHash },
      include: { user: { select: { status: true, deletedAt: true } } },
    })
    if (!row) throw new Error('invalid_grant: refresh token not found')
    if (row.revokedAt) throw new Error('invalid_grant: refresh token revoked')
    if (row.expiresAt.getTime() < Date.now())
      throw new Error('invalid_grant: refresh token expired')
    if (row.clientId !== client.client_id) throw new Error('invalid_grant: client mismatch')
    if (!row.user || row.user.status !== 'ACTIVE' || row.user.deletedAt !== null) {
      await revokeOAuthTokensForUser(row.userId)
      throw new Error('invalid_grant: user is not active')
    }

    let scopes = row.scopes
    if (requestedScopes && requestedScopes.length > 0) {
      const requested = new Set(requestedScopes)
      scopes = row.scopes.filter((s: string) => requested.has(s))
      if (scopes.length === 0) throw new Error('invalid_scope')
    }

    return prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      // Refresh tokens are single-use (RFC 6749 §10.4): a lost race means replay.
      const consumed = await tx.oAuthRefreshToken.updateMany({
        where: { id: row.id, revokedAt: null },
        data: { revokedAt: new Date() },
      })
      if (consumed.count !== 1) {
        // Treat replay as theft and revoke the whole chain (RFC 8252 §6.1).
        await tx.oAuthAccessToken.updateMany({
          where: {
            userId: row.userId,
            clientId: row.clientId,
            revokedAt: null,
          },
          data: { revokedAt: new Date() },
        })
        await tx.oAuthRefreshToken.updateMany({
          where: {
            userId: row.userId,
            clientId: row.clientId,
            revokedAt: null,
          },
          data: { revokedAt: new Date() },
        })
        throw new Error('invalid_grant: refresh token replay detected; token chain revoked')
      }

      await tx.oAuthAccessToken.updateMany({
        where: { refreshTokenId: row.id, revokedAt: null },
        data: { revokedAt: new Date() },
      })
      const next = await issueTokenPair(tx, {
        clientId: row.clientId,
        userId: row.userId,
        scopes,
      })
      const newRefreshHash = sha256(next.refresh_token!)
      const newRefresh = await tx.oAuthRefreshToken.findUnique({
        where: { tokenHash: newRefreshHash },
        select: { id: true },
      })
      if (newRefresh) {
        await tx.oAuthRefreshToken.update({
          where: { id: row.id },
          data: { rotatedToId: newRefresh.id },
        })
      }
      return next
    })
  }

  async verifyAccessToken(token: string): Promise<AuthInfo> {
    const result = await verifyOAuthAccessToken(token)
    if (!result) throw new Error('invalid_token')
    return result
  }

  async revokeToken(
    client: OAuthClientInformationFull,
    request: OAuthTokenRevocationRequest,
  ): Promise<void> {
    const tokenHash = sha256(request.token)
    // RFC 7009 §2.1: revoking either token of a pair revokes the other.
    const accessRow = await prisma.oAuthAccessToken.findFirst({
      where: { tokenHash, clientId: client.client_id, revokedAt: null },
      select: { id: true, refreshTokenId: true },
    })
    if (accessRow) {
      await prisma.$transaction([
        prisma.oAuthAccessToken.update({
          where: { id: accessRow.id },
          data: { revokedAt: new Date() },
        }),
        ...(accessRow.refreshTokenId
          ? [
              prisma.oAuthRefreshToken.updateMany({
                where: { id: accessRow.refreshTokenId, revokedAt: null },
                data: { revokedAt: new Date() },
              }),
            ]
          : []),
      ])
      return
    }

    const refreshRow = await prisma.oAuthRefreshToken.findFirst({
      where: { tokenHash, clientId: client.client_id, revokedAt: null },
      select: { id: true },
    })
    if (refreshRow) {
      await prisma.$transaction([
        prisma.oAuthRefreshToken.update({
          where: { id: refreshRow.id },
          data: { revokedAt: new Date() },
        }),
        prisma.oAuthAccessToken.updateMany({
          where: { refreshTokenId: refreshRow.id, revokedAt: null },
          data: { revokedAt: new Date() },
        }),
      ])
    }
  }
}

export const oauthService = new AgencyOSOAuthProvider()
