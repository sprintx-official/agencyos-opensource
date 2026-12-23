import { Router, Response } from 'express'
import { AuthRequest } from '../../shared/middleware/auth'
import { clientGate } from '../../shared/middleware/client-gate'
import { badRequest } from '../../shared/lib/http-error'
import { avatarUpload } from '../../shared/lib/avatar-upload'
import * as avatarService from './users.avatar.service'

export const userAvatarRouter = Router()

userAvatarRouter.post(
  '/:id/avatar',
  clientGate({ allow: 'both' }),
  avatarUpload.single('avatar'),
  async (req: AuthRequest, res: Response) => {
    if (!req.file) throw badRequest('NO_FILE', 'No file uploaded')
    res.json({
      data: await avatarService.replaceAvatar(req.user!, req.params.id as string, req.file),
    })
  },
)

userAvatarRouter.delete(
  '/:id/avatar',
  clientGate({ allow: 'both' }),
  async (req: AuthRequest, res: Response) => {
    res.json({ data: await avatarService.removeAvatar(req.user!, req.params.id as string) })
  },
)

userAvatarRouter.get(
  '/:id/avatar-url',
  clientGate({ allow: 'both' }),
  async (req: AuthRequest, res: Response) => {
    res.json({ data: await avatarService.getAvatarUrl(req.params.id as string) })
  },
)
