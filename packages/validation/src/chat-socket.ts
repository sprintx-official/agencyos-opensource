import { z } from 'zod'

const conversationId = z.string().min(1)
const messageId = z.string().min(1)

export const chatJoinSchema = z.object({ conversationId })

export const chatLeaveSchema = z.object({ conversationId })

export const chatSendSchema = z.object({
  conversationId,
  content: z.string(),
  parentMessageId: z.string().optional(),
  quotedMessageId: z.string().optional(),
  alsoSendToMain: z.boolean().optional(),
  mentions: z.unknown().optional(),
  fileAttachments: z
    .array(
      z.object({
        fileId: z.string(),
        fileName: z.string(),
        fileSize: z.number(),
        mimeType: z.string(),
        fileType: z.string().optional(),
        storageUrl: z.string().url().optional(),
        previewUrl: z.string().url().optional(),
        width: z.number().int().positive().optional(),
        height: z.number().int().positive().optional(),
        durationMs: z.number().int().nonnegative().optional(),
        waveform: z.array(z.number().min(0).max(1)).max(128).optional(),
      }),
    )
    .optional(),
  references: z.unknown().optional(),
  clientMessageId: z.string().max(64).optional(),
})

const chatEditMentionsSchema = z
  .object({
    userIds: z.array(z.string()),
    everyone: z.boolean(),
    here: z.boolean(),
  })
  .strict()

export const chatEditSchema = z.object({
  conversationId,
  messageId,
  content: z.string(),
  mentions: chatEditMentionsSchema.optional(),
})

export const chatDeleteSchema = z.object({ conversationId, messageId })

export const chatReactSchema = z.object({
  conversationId,
  messageId,
  emoji: z.string().min(1),
  react: z.boolean().optional(),
})

export const chatPinSchema = z.object({ conversationId, messageId, pin: z.boolean() })

export const chatReadSchema = z
  .object({
    conversationId,
    messageIds: z.array(z.string()).max(500).optional(),
    readSeq: z.number().int().min(0).optional(),
  })
  .refine((d) => (d.messageIds?.length ?? 0) > 0 || d.readSeq !== undefined)

export const chatThreadReadSchema = z.object({
  conversationId,
  parentMessageId: messageId,
  throughMessageId: messageId,
})

export const chatTypingSchema = z.object({ conversationId })
