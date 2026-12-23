import { z } from 'zod'

export const createCommentSchema = z
  .object({
    content: z.string().trim().max(4000, 'Comment is too long').default(''),
    mentions: z
      .object({
        userIds: z.array(z.string().uuid()).max(100),
        everyone: z.literal(false).optional(),
        here: z.literal(false).optional(),
      })
      .optional(),
    references: z
      .array(
        z.object({
          type: z.enum(['doc', 'task']),
          id: z.string().uuid(),
        }),
      )
      .max(50)
      .optional(),
    attachmentIds: z.array(z.string().uuid()).max(20).optional(),
  })
  .refine((value) => value.content.length > 0 || (value.attachmentIds?.length ?? 0) > 0, {
    message: 'Comment is required',
    path: ['content'],
  })

export const commentReactionSchema = z.object({
  emoji: z.string().min(1, 'Emoji is required').max(32, 'Emoji is too long'),
})
