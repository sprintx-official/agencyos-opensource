import { Router, Response } from 'express'
import { BD_ROLES } from '@agencyos/types'
import { AuthRequest } from '../../shared/middleware/auth'
import { requireRole } from '../../shared/middleware/roles'
import { validate } from '../../shared/middleware/validate'
import { badRequest } from '../../shared/lib/http-error'
import { idParamSchema } from '../../shared/lib/uuid-params'
import { avatarUpload } from '../../shared/lib/avatar-upload'
import { removeProjectAvatar, replaceProjectAvatar } from './projects.avatar.service'

export const projectAvatarRouter = Router()

const editors = requireRole('OWNER', ...BD_ROLES)

projectAvatarRouter.post(
  '/:id/avatar',
  editors,
  validate(idParamSchema, 'params'),
  avatarUpload.single('avatar'),
  async (req: AuthRequest, res: Response) => {
    if (!req.file) throw badRequest('NO_FILE', 'No file uploaded')
    res.json({ data: await replaceProjectAvatar(req.user!, req.params.id as string, req.file) })
  },
)

projectAvatarRouter.delete(
  '/:id/avatar',
  editors,
  validate(idParamSchema, 'params'),
  async (req: AuthRequest, res: Response) => {
    res.json({ data: await removeProjectAvatar(req.user!, req.params.id as string) })
  },
)
