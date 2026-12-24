import { Request, Response, NextFunction } from 'express'
import { verifyAccessToken, type TokenPayload } from '../lib/tokens'
import { accessStateOf } from '../access/access-state'
import { grantFor } from '../access/module-routes'
import type { Lookup } from '../access/lookups'
import type { ModuleAccess } from '@agencyos/types'

export interface AuthRequest extends Request {
  user?: {
    userId: string
    role: string
  }
}

/** Cuts this request's answer, and its filters, down to what a picker needs. */
function trimToPicker(req: AuthRequest, res: Response, lookup: Lookup, access: ModuleAccess) {
  // Several routers can authenticate the same request.
  if (res.locals.picker) return
  res.locals.picker = lookup.name
  if (lookup.query) {
    const query = Object.fromEntries(
      Object.entries(req.query ?? {}).filter(([key]) => lookup.query?.includes(key)),
    )
    Object.defineProperty(req, 'query', { value: query, writable: true, configurable: true })
  }
  const send = res.json.bind(res)
  res.json = (body) => send(res.statusCode < 400 ? lookup.trim(body, access) : body)
}

export function authenticate(req: AuthRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Missing or invalid token' } })
    return
  }

  let payload: TokenPayload
  try {
    payload = verifyAccessToken(header.split(' ')[1])
  } catch {
    res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Invalid or expired token' } })
    return
  }

  // The stored role wins over the one signed into the token, so changes apply at once.
  const state = accessStateOf(payload.userId)
  let role = state?.role ?? payload.role
  if (state?.accessRole) {
    const grant = grantFor(state.accessRole.modules, req.method, req.originalUrl)
    if (!grant) {
      res.status(403).json({
        error: { code: 'MODULE_FORBIDDEN', message: 'Your role does not allow this' },
      })
      return
    }
    role = grant.role
    if (grant.lookup) trimToPicker(req, res, grant.lookup, state.accessRole.modules)
  }
  req.user = { ...payload, role }
  next()
}
