import bcrypt from 'bcrypt'
import type { OAuthClientInformationFull } from '@modelcontextprotocol/sdk/shared/auth.js'
import type { OAuthRegisteredClientsStore } from '@modelcontextprotocol/sdk/server/auth/clients.js'
import { prisma } from '../../shared/lib/prisma'
import { logger } from '../../shared/lib/logger'
import { generateOpaqueToken } from './oauth.tokens'

const BCRYPT_COST = 10
const DEFAULT_GRANT_TYPES = ['authorization_code', 'refresh_token'] as const
const DEFAULT_RESPONSE_TYPES = ['code'] as const
export const SUPPORTED_SCOPES = new Set(['bd:read'])

function clientToFull(row: {
  clientId: string
  clientName: string
  redirectUris: string[]
  scopes: string[]
  tokenEndpointAuthMethod: string
  createdAt: Date
}): OAuthClientInformationFull {
  return {
    client_id: row.clientId,
    client_name: row.clientName,
    redirect_uris: row.redirectUris as [string, ...string[]],
    token_endpoint_auth_method: row.tokenEndpointAuthMethod,
    grant_types: [...DEFAULT_GRANT_TYPES],
    response_types: [...DEFAULT_RESPONSE_TYPES],
    scope: row.scopes.join(' '),
    client_id_issued_at: Math.floor(row.createdAt.getTime() / 1000),
  }
}

export const clientsStore: OAuthRegisteredClientsStore = {
  async getClient(clientId) {
    const row = await prisma.oAuthClient.findUnique({ where: { clientId } })
    if (!row) return undefined
    return clientToFull(row)
  },

  async registerClient(metadata) {
    const requestedScopes = (metadata.scope ?? '').split(/\s+/).filter(Boolean)
    const scopes =
      requestedScopes.length === 0
        ? ['bd:read']
        : requestedScopes.filter((s: string) => SUPPORTED_SCOPES.has(s))

    if (scopes.length === 0) {
      throw new Error('invalid_scope: supported scope is bd:read')
    }

    const clientId = `mcp_${generateOpaqueToken().slice(0, 24)}`
    const tokenEndpointAuthMethod = metadata.token_endpoint_auth_method ?? 'none'

    let clientSecret: string | undefined
    let clientSecretHash: string | null = null
    if (tokenEndpointAuthMethod !== 'none') {
      clientSecret = generateOpaqueToken()
      clientSecretHash = await bcrypt.hash(clientSecret, BCRYPT_COST)
    }

    const row = await prisma.oAuthClient.create({
      data: {
        clientId,
        clientName: metadata.client_name ?? 'Unnamed MCP client',
        redirectUris: metadata.redirect_uris,
        scopes,
        clientSecretHash,
        tokenEndpointAuthMethod,
        metadata: metadata as never,
      },
    })

    logger.info(
      { clientId: row.clientId, clientName: row.clientName, scopes },
      'oauth client registered',
    )

    return {
      ...clientToFull(row),
      ...(clientSecret ? { client_secret: clientSecret } : {}),
    }
  },
}
