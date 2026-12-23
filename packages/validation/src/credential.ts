import { z } from 'zod'

const credentialTypeEnum = z.enum([
  'API_KEY',
  'LOGIN',
  'URL',
  'DATABASE',
  'SSH_KEY',
  'ENV_VAR',
  'OTHER',
])

export const createCredentialSchema = z.object({
  accountId: z.string().uuid(),
  projectId: z.string().uuid().optional().or(z.literal('')),
  environmentId: z.string().uuid(),
  label: z.string().min(1, 'Label is required').max(200),
  type: credentialTypeEnum,
  value: z.record(z.string(), z.string().nullable()),
  source: z.string().optional(),
  restricted: z.boolean().optional(),
})

export const updateCredentialSchema = createCredentialSchema
  .omit({ accountId: true, projectId: true })
  .partial()

export const upsertCredentialShareSchema = z.object({
  userId: z.string().uuid(),
  level: z.enum(['VIEWER', 'EDITOR']),
})

export const updateCredentialShareSchema = z.object({
  level: z.enum(['VIEWER', 'EDITOR']),
})

export const bulkCreateCredentialSchema = z.object({
  accountId: z.string().uuid(),
  projectId: z.string().uuid().optional().or(z.literal('')),
  environmentId: z.string().uuid(),
  items: z
    .array(
      z.object({
        label: z.string().min(1, 'Label is required').max(200),
        type: credentialTypeEnum,
        value: z.record(z.string(), z.string().nullable()),
        source: z.string().optional(),
      }),
    )
    .min(1, 'At least one credential is required')
    .max(100, 'Cannot create more than 100 credentials at once'),
})
