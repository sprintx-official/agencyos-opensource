import { z } from 'zod'
import { makeFilterListSchema } from './list-filters'

export const blockerFilterFieldEnum = z.enum(['status', 'assignedToId', 'projectId'])

const { conditionSchema, listSchema } = makeFilterListSchema(blockerFilterFieldEnum)

export const blockerFilterConditionSchema = conditionSchema
export const blockerFilterListSchema = listSchema

export type BlockerFilterField = z.infer<typeof blockerFilterFieldEnum>
export type BlockerFilterCondition = z.infer<typeof blockerFilterConditionSchema>
