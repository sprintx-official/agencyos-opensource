import { Router, Response } from 'express'
import { clientGate } from '../../shared/middleware/client-gate'
import { validate } from '../../shared/middleware/validate'
import { badRequest } from '../../shared/lib/http-error'
import { idParamSchema } from '../../shared/lib/uuid-params'
import { requireConversationAccess } from '../../shared/lib/require-conversation-access'
import { avatarUpload } from '../../shared/lib/avatar-upload'
import { removeChannelAvatar, replaceChannelAvatar } from './channels.avatar.service'

export const channelAvatarRouter = Router()

const channelMembers = [
  clientGate({ allow: 'team-only' }),
  validate(idParamSchema, 'params'),
  requireConversationAccess('write', { types: ['CHANNEL'], teamOnly: true }),
]

channelAvatarRouter.post(
  '/:id/avatar',
  ...channelMembers,
  avatarUpload.single('avatar'),
  async (req, res: Response) => {
    if (!req.file) throw badRequest('NO_FILE', 'No file uploaded')
    res.json({ data: await replaceChannelAvatar(req.params.id as string, req.file) })
  },
)

channelAvatarRouter.delete('/:id/avatar', ...channelMembers, async (req, res: Response) => {
  res.json({ data: await removeChannelAvatar(req.params.id as string) })
})
