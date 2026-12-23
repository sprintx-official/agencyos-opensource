import { createDeliverableSchema, updateDeliverableSchema } from '@agencyos/validation'
import type { DeliverableInfo } from '@agencyos/types'
import type { z } from 'zod'

export type CreateDeliverableForm = z.input<typeof createDeliverableSchema>
export type UpdateDeliverableForm = z.input<typeof updateDeliverableSchema>

export function buildDeliverableDefaults(
  deliverable: DeliverableInfo | undefined,
): CreateDeliverableForm {
  if (!deliverable) {
    return {
      name: '',
      description: '',
      status: 'PENDING' as const,
      billingType: 'FIXED' as const,
      orderType: 'NEW' as const,
      budget: '',
      hourlyRate: null,
      budgetHours: null,
      salesChannelId: '',
      platformOrderId: '',
      tip: null,
      bookingMonth: '',
      realDeadline: '',
      internalDeadline: '',
      orderAcceptedOn: '',
      startDate: '',
      endDate: '',
      assignedToId: '',
      clientRating: null,
      clientRatingUnavailable: false,
    }
  }
  return {
    name: deliverable.name,
    description: deliverable.description || '',
    status: deliverable.status,
    billingType: deliverable.billingType,
    orderType: deliverable.orderType ?? ('NEW' as const),
    budget: deliverable.budget || '',
    hourlyRate: deliverable.hourlyRate ? Number(deliverable.hourlyRate) : null,
    budgetHours: deliverable.budgetHours ? Number(deliverable.budgetHours) : null,
    salesChannelId: deliverable.salesChannelId || '',
    platformOrderId: deliverable.platformOrderId || '',
    tip: deliverable.tip ? Number(deliverable.tip) : null,
    bookingMonth: deliverable.bookingMonth?.split('T')[0]?.slice(0, 7) || '',
    realDeadline: deliverable.realDeadline?.split('T')[0] || '',
    internalDeadline: deliverable.internalDeadline?.split('T')[0] || '',
    orderAcceptedOn: deliverable.orderAcceptedOn?.split('T')[0] || '',
    startDate: deliverable.startDate?.split('T')[0] || '',
    endDate: deliverable.endDate?.split('T')[0] || '',
    assignedToId: deliverable.assignedToId || '',
    clientRating: deliverable.clientRating ?? null,
    clientRatingUnavailable: deliverable.clientRatingUnavailable,
  }
}

const CREATE_DROP_IF_EMPTY = [
  'assignedToId',
  'salesChannelId',
  'description',
  'platformOrderId',
  'realDeadline',
  'orderAcceptedOn',
  'startDate',
  'endDate',
  'bookingMonth',
] as const

const UPDATE_NULL_IF_EMPTY = [
  'assignedToId',
  'salesChannelId',
  'description',
  'startDate',
  'endDate',
  'realDeadline',
  'internalDeadline',
] as const

function normalizeMoney(payload: Record<string, unknown>) {
  if (payload.clientRatingUnavailable || payload.clientRating === '') payload.clientRating = null
  if (payload.budget) payload.budget = String(payload.budget).replace(/,/g, '')
  if (payload.hourlyRate) payload.hourlyRate = Number(String(payload.hourlyRate).replace(/,/g, ''))
}

export function buildCreatePayload(data: CreateDeliverableForm): Record<string, unknown> {
  const payload: Record<string, unknown> = { ...data }
  for (const key of CREATE_DROP_IF_EMPTY) if (!payload[key]) delete payload[key]
  normalizeMoney(payload)
  return payload
}

export function buildUpdatePayload(data: UpdateDeliverableForm): Record<string, unknown> {
  const payload: Record<string, unknown> = { ...data }
  for (const key of UPDATE_NULL_IF_EMPTY) if (payload[key] === '') payload[key] = null
  normalizeMoney(payload)
  return payload
}
