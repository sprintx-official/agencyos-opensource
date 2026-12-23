import type { NextFunction, Request, Response } from 'express'
import { verifyPat } from '../personal-access-tokens/pat.service'

export async function requireFinanceToken(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization
  const verified = header?.startsWith('Bearer ')
    ? await verifyPat(header.slice('Bearer '.length).trim())
    : null
  if (!verified) {
    res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Invalid or expired token' } })
    return
  }
  if (!verified.pat.scopes.includes('finance:read') || verified.user.role !== 'OWNER') {
    res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Token lacks finance:read' } })
    return
  }
  next()
}
