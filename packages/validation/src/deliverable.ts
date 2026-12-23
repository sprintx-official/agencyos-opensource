import { z } from 'zod'

const deliverableStatusEnum = z.enum([
  'PENDING',
  'IN_PROGRESS',
  'IN_REVIEW',
  'COMPLETED',
  'ON_HOLD',
  'CANCELLED',
])

const billingTypeEnum = z.enum(['FIXED', 'HOURLY'])

const moneyString = z
  .string()
  .transform((v) => v.replace(/,/g, '').trim())
  .refine((v) => v === '' || !isNaN(Number(v)), 'Must be a valid number')

const hoursString = z
  .string()
  .min(1)
  .refine(
    (v) => Number.isFinite(Number(v.trim())) && Number(v.trim()) > 0,
    'Must be a valid number',
  )

const deliverableOrderTypeEnum = z.enum(['NEW', 'REPEAT', 'RETAINER'])

const clientRatingSchema = z
  .union([z.coerce.number().int().min(1).max(5), z.null(), z.literal('')])
  .optional()

const createDeliverableRatingFields = {
  clientRating: clientRatingSchema,
  clientRatingUnavailable: z.boolean().optional().default(false),
}

const updateDeliverableRatingFields = {
  clientRating: clientRatingSchema,
  clientRatingUnavailable: z.boolean().optional(),
}

function withRatingState<T extends z.ZodRawShape>(schema: z.ZodObject<T>) {
  return schema.refine(
    (data) => {
      const row = data as { clientRatingUnavailable?: boolean; clientRating?: number | null | '' }
      return !(
        row.clientRatingUnavailable &&
        row.clientRating !== undefined &&
        row.clientRating !== null &&
        row.clientRating !== ''
      )
    },
    {
      message: 'Clear the client rating when marking no rating provided',
      path: ['clientRating'],
    },
  )
}

export const createDeliverableSchema = withRatingState(
  z.object({
    name: z.string().min(1, 'Name is required'),
    description: z.string().optional().or(z.literal('')),
    status: deliverableStatusEnum,
    billingType: billingTypeEnum,
    orderType: deliverableOrderTypeEnum,
    budget: z.union([moneyString, z.number()]).optional().or(z.literal('')),
    tip: z.union([moneyString, z.number()]).optional().nullable(),
    hourlyRate: z.union([moneyString, z.number()]).optional().nullable(),
    budgetHours: z.union([moneyString, z.number()]).optional().nullable(),
    salesChannelId: z.string().optional().or(z.literal('')),
    platformOrderId: z.string().optional().or(z.literal('')),
    startDate: z.string().optional().or(z.literal('')),
    endDate: z.string().optional().or(z.literal('')),
    realDeadline: z.string().optional().or(z.literal('')),
    internalDeadline: z.string().min(1, 'Internal deadline is required'),
    orderAcceptedOn: z.string().optional().or(z.literal('')),
    actualDeliveredOn: z.string().optional().or(z.literal('')),
    bookingMonth: z.string().optional().or(z.literal('')),
    order: z.number().int().optional(),
    assignedToId: z.string().optional().or(z.literal('')),
    ...createDeliverableRatingFields,
  }),
)

export const updateDeliverableSchema = withRatingState(
  z.object({
    name: z.string().min(1).optional(),
    description: z.string().nullable().optional(),
    status: deliverableStatusEnum.optional(),
    billingType: billingTypeEnum.optional(),
    orderType: deliverableOrderTypeEnum.optional(),
    budget: z.union([moneyString, z.number()]).optional().nullable(),
    tip: z.union([moneyString, z.number()]).optional().nullable(),
    hourlyRate: z.union([moneyString, z.number()]).optional().nullable(),
    budgetHours: z.union([moneyString, z.number()]).optional().nullable(),
    salesChannelId: z.string().optional().nullable().or(z.literal('')),
    platformOrderId: z.string().optional().or(z.literal('')),
    startDate: z.string().nullable().optional(),
    endDate: z.string().nullable().optional(),
    realDeadline: z.string().nullable().optional(),
    internalDeadline: z.string().nullable().optional(),
    orderAcceptedOn: z.string().optional().or(z.literal('')),
    actualDeliveredOn: z.string().optional().or(z.literal('')),
    bookingMonth: z.string().optional().or(z.literal('')),
    order: z.number().int().optional(),
    completedAt: z.string().nullable().optional(),
    assignedToId: z.string().optional().nullable().or(z.literal('')),
    revisionCount: z.number().int().min(0).optional(),
    ...updateDeliverableRatingFields,
  }),
)

export const createDeliveryLogSchema = z.object({
  notes: z.string().optional().or(z.literal('')),
  deliveredAt: z.string().optional(),
})

export const createTimeEntrySchema = z.object({
  hours: z.union([hoursString, z.number().positive()]),
  date: z.string().min(1, 'Date is required'),
  description: z.string().optional().or(z.literal('')),
})

export const updateTimeEntrySchema = z.object({
  hours: z.union([hoursString, z.number().positive()]).optional(),
  date: z.string().min(1).optional(),
  description: z.string().nullable().optional(),
})
