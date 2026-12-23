import { z } from 'zod'
import { filterOperatorEnum, makeFilterListSchema } from './list-filters'

export const accountFilterFieldEnum = z.enum([
  'direction',
  'source',
  'status',
  'owner',
  'tag',
  'country',
  'platforms',
  'salesChannel',
  'estimatedValue',
  'lostReason',
  'lostNote',
  'email',
  'phone',
  'contactedAt',
  'lastContactDate',
  'nextStepDueAt',
  'createdAt',
  'updatedAt',
  'createdBy',
  'hasNextStep',
  'hasOpenProject',
])

export const accountFilterOperatorEnum = filterOperatorEnum

const { conditionSchema, listSchema } = makeFilterListSchema(accountFilterFieldEnum)

export const accountFilterConditionSchema = conditionSchema
export const accountFilterListSchema = listSchema

export type AccountFilterField = z.infer<typeof accountFilterFieldEnum>
export type AccountFilterOperator = z.infer<typeof accountFilterOperatorEnum>
export type AccountFilterCondition = z.infer<typeof accountFilterConditionSchema>
