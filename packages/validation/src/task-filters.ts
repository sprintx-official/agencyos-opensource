import { z } from 'zod'
import { makeFilterListSchema } from './list-filters'

export const taskFilterFieldEnum = z.enum([
  'assignedToId',
  'projectId',
  'priority',
  'type',
  'status',
  'completedProjects',
])

const { conditionSchema, listSchema } = makeFilterListSchema(taskFilterFieldEnum)

export const taskFilterConditionSchema = conditionSchema
export const taskFilterListSchema = listSchema

export type TaskFilterField = z.infer<typeof taskFilterFieldEnum>
export type TaskFilterCondition = z.infer<typeof taskFilterConditionSchema>
