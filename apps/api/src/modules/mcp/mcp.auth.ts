import { type Request, type Response, type NextFunction } from 'express'
import { verifyPat } from '../personal-access-tokens/pat.service'
import { verifyOAuthAccessToken } from '../mcp-oauth/oauth.service'

export interface McpAuthRequest extends Request {
  mcp?: {
    pat: { id: string; userId: string; scopes: string[] }
    user: { id: string; role: string }
    bearerKind: 'pat' | 'oauth'
  }
}

const MIN_SCOPE_REQUIRED: ReadonlyArray<string> = ['bd:read']
const PAT_PREFIX = 'agos_pat_'

async function verifyBearer(token: string): Promise<(McpAuthRequest['mcp'] & object) | null> {
  if (token.startsWith(PAT_PREFIX)) {
    const v = await verifyPat(token)
    if (!v) return null
    return {
      pat: v.pat,
      user: v.user,
      bearerKind: 'pat',
    }
  }
  const v = await verifyOAuthAccessToken(token)
  if (!v) return null
  return {
    // OAuth tokens reuse the `pat` slot (id = clientId) so the audit logger needs no OAuth awareness.
    pat: { id: v.clientId, userId: v.userId, scopes: v.scopes },
    user: { id: v.userId, role: v.role },
    bearerKind: 'oauth',
  }
}

export async function requireMcpAuth(
  req: McpAuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const header = req.headers.authorization
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({
      error: { code: 'UNAUTHORIZED', message: 'Missing bearer token' },
    })
    return
  }
  const token = header.slice('Bearer '.length).trim()
  const verified = await verifyBearer(token)
  if (!verified) {
    res.status(401).json({
      error: { code: 'UNAUTHORIZED', message: 'Invalid or expired token' },
    })
    return
  }
  const hasScope = MIN_SCOPE_REQUIRED.every((s) => verified.pat.scopes.includes(s))
  if (!hasScope) {
    res.status(403).json({
      error: { code: 'FORBIDDEN', message: 'Token lacks required scope' },
    })
    return
  }
  req.mcp = verified
  next()
}
