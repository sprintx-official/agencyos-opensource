import { Router } from 'express'
import { mcpAuthRouter } from '@modelcontextprotocol/sdk/server/auth/router.js'
import { oauthService } from './oauth.service'

function issuerUrl(): URL {
  const v = process.env.OAUTH_ISSUER
  if (v) return new URL(v)
  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      'OAUTH_ISSUER is required in production. Set it to the public HTTPS origin of this API (e.g. https://api.your-domain.com).',
    )
  }
  const port = process.env.PORT ?? '4000'
  return new URL(`http://localhost:${port}`)
}

// Must be mounted at the app root: the SDK advertises /.well-known/oauth-* at root paths.
export const oauthRouter = Router()

oauthRouter.use(
  mcpAuthRouter({
    provider: oauthService,
    issuerUrl: issuerUrl(),
    serviceDocumentationUrl: new URL(
      '/docs/bd-mcp-connector-setup',
      process.env.FRONTEND_URL ?? 'http://localhost:5173',
    ),
    scopesSupported: ['bd:read'],
    resourceName: 'AgencyOS BD',
  }),
)
