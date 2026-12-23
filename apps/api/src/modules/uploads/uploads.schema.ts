import { z } from 'zod'

const optionalId = z.string().min(1).optional()

export const uploadBodySchema = z.object({
  projectId: optionalId,
  accountId: optionalId,
  deliverableId: optionalId,
  docId: optionalId,
})

const messageIdsField = z
  .string()
  .optional()
  .transform((raw, ctx) => {
    try {
      return JSON.parse(raw || '[]') as unknown
    } catch {
      ctx.addIssue({ code: 'custom', message: 'Invalid messageIds JSON' })
      return z.NEVER
    }
  })
  .pipe(z.array(z.string().nullable(), { error: 'messageIds must be an array' }))

export const importAttachmentsBodySchema = z.object({
  projectId: optionalId,
  accountId: optionalId,
  deliverableId: optionalId,
  messageIds: messageIdsField,
})
