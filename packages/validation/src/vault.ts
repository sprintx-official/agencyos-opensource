import { z } from 'zod'

export const envKindEnum = z.enum(['PROD', 'STAGING', 'DEV', 'OTHER'])
export const shareLevelEnum = z.enum(['VIEWER', 'EDITOR'])

const optionalUuid = z.string().uuid().optional().or(z.literal(''))

export const createVaultEnvironmentSchema = z.object({
  accountId: z.string().uuid(),
  projectId: optionalUuid,
  name: z.string().min(1, 'Name is required').max(80),
  kind: envKindEnum.optional(),
  description: z.string().max(500).optional(),
  shareWithAllMembers: z.boolean().optional(),
})

export const updateVaultEnvironmentSchema = z.object({
  name: z.string().min(1).max(80).optional(),
  kind: envKindEnum.optional(),
  description: z.string().max(500).nullable().optional(),
  shareWithAllMembers: z.boolean().optional(),
})

export const upsertVaultShareSchema = z.object({
  userId: z.string().uuid(),
  level: shareLevelEnum,
})

export const updateVaultShareSchema = z.object({
  level: shareLevelEnum,
})
