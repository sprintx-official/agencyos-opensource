import { z } from 'zod'

export const createDocSchema = z.object({
  title: z.string().min(1, 'Title is required'),
  content: z.string().optional().or(z.literal('')),
  projectId: z.string().uuid().optional().nullable(),
  accountId: z.string().uuid().optional().nullable(),
  deliverableId: z.string().uuid().optional().nullable(),
  parentId: z.string().uuid().optional().nullable(),
  isPinned: z.boolean().optional(),
  tagIds: z.array(z.string().uuid()).optional(),
  shareWith: z
    .array(
      z.object({
        userId: z.string().uuid(),
        permission: z.enum(['VIEW', 'EDIT']),
      }),
    )
    .optional(),
})

export const updateDocSchema = z.object({
  title: z.string().min(1).optional(),
  content: z.string().optional(),
  projectId: z.string().uuid().optional().nullable(),
  accountId: z.string().uuid().optional().nullable(),
  deliverableId: z.string().uuid().optional().nullable(),
  inheritsSharing: z.boolean().optional(),
  isPinned: z.boolean().optional(),
})

export const createDocTagSchema = z.object({
  name: z.string().min(1, 'Tag name is required').max(50),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, 'Invalid hex color')
    .optional()
    .nullable(),
})

export const updateDocTagSchema = z.object({
  name: z.string().min(1).max(50).optional(),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, 'Invalid hex color')
    .optional()
    .nullable(),
})

export const shareDocSchema = z.object({
  users: z
    .array(
      z.object({
        userId: z.string().uuid(),
        permission: z.enum(['VIEW', 'EDIT']),
      }),
    )
    .min(1),
})

export const enablePublicLinkSchema = z.object({
  password: z.string().min(4).max(100).optional(),
})

export const updateDocShareSchema = z.object({
  permission: z.enum(['VIEW', 'EDIT']),
})

export const assignDocTagSchema = z.object({
  tagId: z.string().uuid(),
})

export const importDocsBodySchema = z.object({
  parentId: z.string().uuid().optional().nullable(),
  projectId: z.string().uuid().optional().nullable(),
  accountId: z.string().uuid().optional().nullable(),
  deliverableId: z.string().uuid().optional().nullable(),
  tagIds: z.array(z.string().uuid()).optional(),
})
