import { z } from 'zod'
import { makeFilterListSchema } from './list-filters'

export const deliverableFilterFieldEnum = z.enum([
  'status',
  'project',
  'account',
  'assignee',
  'salesChannel',
  'billingType',
  'orderType',
  'budget',
  'bookingMonth',
  'internalDeadline',
  'realDeadline',
  'startDate',
  'actualDeliveredOn',
  'orderAcceptedOn',
  'createdAt',
  'hasAssignee',
  'isOverdue',
])

const { conditionSchema, listSchema } = makeFilterListSchema(deliverableFilterFieldEnum)

export const deliverableFilterConditionSchema = conditionSchema
export const deliverableFilterListSchema = listSchema

export type DeliverableFilterField = z.infer<typeof deliverableFilterFieldEnum>
export type DeliverableFilterCondition = z.infer<typeof deliverableFilterConditionSchema>
