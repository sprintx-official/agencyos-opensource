import type { NextFunction, Request, Response } from 'express'
import { verifyPat } from '../personal-access-tokens/pat.service'
import { COMPUTER_SCOPE } from './computer-orders.service'

export interface ComputerRequest extends Request {
  computerUserId?: string
}

export async function requireComputerToken(
  req: ComputerRequest,
  res: Response,
  next: NextFunction,
) {
  const header = req.headers.authorization
  const verified = header?.startsWith('Bearer ')
    ? await verifyPat(header.slice('Bearer '.length).trim())
    : null
  if (!verified) {
    res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Invalid or expired token' } })
    return
  }
  if (!verified.pat.scopes.includes(COMPUTER_SCOPE)) {
    res.status(403).json({ error: { code: 'FORBIDDEN', message: `Token lacks ${COMPUTER_SCOPE}` } })
    return
  }
  req.computerUserId = verified.user.id
  next()
}
