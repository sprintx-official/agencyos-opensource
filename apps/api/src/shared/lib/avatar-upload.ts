import multer from 'multer'
import { badRequest } from './http-error'
import { deleteStorageObject } from './storage'
import { logger } from './logger'
import type { ConversationLite } from './conversation-access'
import { getIO } from '../socket/index'
import { broadcastConversationUpdated } from '../socket/conversation-broadcast'

const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp']
export const INVALID_IMAGE_MESSAGE = 'Only JPG, PNG, and WebP images are allowed'

export const avatarUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME_TYPES.includes(file.mimetype)) cb(null, true)
    else cb(badRequest('INVALID_FILE', INVALID_IMAGE_MESSAGE))
  },
})

export function isAllowedImage(buffer: Buffer): boolean {
  const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff
  const isPng = buffer
    .subarray(0, 8)
    .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  const isWebp =
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  return isJpeg || isPng || isWebp
}

export async function deleteStoredAvatar(key: string | null | undefined): Promise<void> {
  if (!key || key.startsWith('http')) return
  try {
    await deleteStorageObject(key)
  } catch (err) {
    logger.warn({ err, key }, 'Failed to delete replaced avatar object')
  }
}

export function notifyConversationChanged(conversation: ConversationLite): void {
  try {
    broadcastConversationUpdated(getIO(), conversation, new Date())
  } catch (err) {
    logger.warn({ err, conversationId: conversation.id }, 'Conversation change broadcast skipped')
  }
}
