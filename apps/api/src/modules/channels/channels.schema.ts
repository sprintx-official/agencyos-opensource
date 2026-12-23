import { z } from 'zod'

export const createChannelSchema = z.object({
  name: z.string().trim().min(1).max(80),
  memberIds: z.array(z.string().uuid()).default([]),
})

export const renameChannelSchema = z.object({
  name: z.string().trim().min(1).max(80),
})

export const addMembersSchema = z.object({
  memberIds: z.array(z.string().uuid()).min(1),
})

export type CreateChannelInput = z.infer<typeof createChannelSchema>
export type RenameChannelInput = z.infer<typeof renameChannelSchema>
