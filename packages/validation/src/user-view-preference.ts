import { z } from 'zod'

const VIEW_KEYS = [
  'accounts.list',
  'opportunities.list',
  'deliverables.list',
  'blockers.list',
  'tasks.list',
  'projects.deliverables',
  'hiring.candidates.list',
] as const

export const viewKeySchema = z.enum(VIEW_KEYS)

export const columnPreferenceSchema = z.object({
  id: z.string().min(1).max(80),
  visible: z.boolean(),
  width: z.number().int().min(40).max(1200).optional(),
})

export const listViewConfigSchema = z.object({
  version: z.literal(1),
  columns: z.array(columnPreferenceSchema).max(100),
})

export const upsertViewPreferenceSchema = z.object({
  config: listViewConfigSchema,
})
