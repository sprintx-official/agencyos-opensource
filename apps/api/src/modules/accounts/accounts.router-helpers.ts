import type { Response } from 'express'
import type { AuthRequest } from '../../shared/middleware/auth'
import * as accountsService from './accounts.service'

export async function requireAccount(
  req: AuthRequest,
  res: Response,
  accountId: string,
): Promise<Awaited<ReturnType<typeof accountsService.findAccountForUser>> | null> {
  const account = await accountsService.findAccountForUser(
    accountId,
    req.user!.userId,
    req.user!.role,
  )
  if (!account) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Account not found' } })
    return null
  }
  return account
}
