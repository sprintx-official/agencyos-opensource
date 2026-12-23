import { z } from 'zod'

const isoDateRe = /^\d{4}-\d{2}-\d{2}$/

export const assetTypeSchema = z.string().trim().min(1).max(80)
export const assetConditionSchema = z.enum(['NEW', 'GOOD', 'FAIR', 'DAMAGED'])
export const assetServiceStateSchema = z.enum(['NONE', 'IN_REPAIR', 'RETIRED'])
export const assetStatusSchema = z.enum(['AVAILABLE', 'ASSIGNED', 'IN_REPAIR', 'RETIRED'])

export const createAssetSchema = z
  .object({
    name: z.string().trim().min(1).max(160),
    type: assetTypeSchema,
    serial: z.string().trim().min(1).max(160).optional(),
    purchaseDate: z.string().regex(isoDateRe).optional(),
    condition: assetConditionSchema.optional(),
    specifications: z.string().max(4000).optional(),
    notes: z.string().max(2000).optional(),
  })
  .strict()

export const updateAssetSchema = z
  .object({
    name: z.string().trim().min(1).max(160).optional(),
    type: assetTypeSchema.optional(),
    serial: z.string().trim().min(1).max(160).nullable().optional(),
    purchaseDate: z.string().regex(isoDateRe).nullable().optional(),
    condition: assetConditionSchema.optional(),
    specifications: z.string().max(4000).nullable().optional(),
    notes: z.string().max(2000).nullable().optional(),
  })
  .strict()
  .refine((d) => Object.keys(d).length > 0, { message: 'No fields to update' })

export const assignAssetSchema = z
  .object({
    userId: z.string().uuid(),
    note: z.string().max(2000).optional(),
  })
  .strict()

export const returnAssetSchema = z
  .object({
    condition: assetConditionSchema.optional(),
    note: z.string().max(2000).optional(),
  })
  .strict()

export const serviceStateSchema = z
  .object({
    state: assetServiceStateSchema,
  })
  .strict()

export const assetIdParamSchema = z.object({
  id: z.string().uuid(),
})

export const assetImageIdParamSchema = z.object({
  id: z.string().uuid(),
  imageId: z.string().uuid(),
})

export const assetUserIdParamSchema = z.object({
  userId: z.string().uuid(),
})

export const listAssetsQuerySchema = z
  .object({
    retired: z
      .union([z.literal('true'), z.literal('false')])
      .optional()
      .transform((v) => v === 'true'),
    status: assetStatusSchema.optional(),
    type: assetTypeSchema.optional(),
    assigneeId: z.string().uuid().optional(),
    q: z.string().trim().max(160).optional(),
  })
  .strict()
