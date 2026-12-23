import { describe, expect, it } from 'vitest'
import type { LeaveRequestDTO } from '@agencyos/types'
import { initialMarkLeaveForm, toAdminApprovedLeaveInput } from './mark-leave-form'

const userId = '123e4567-e89b-42d3-a456-426614174000'

describe('mark leave form', () => {
  it('builds only Half-day conditional values', () => {
    const body = toAdminApprovedLeaveInput(userId, {
      type: 'SICK',
      kind: 'HALF_DAY',
      half: 'SECOND',
      startDate: '2026-08-04',
      endDate: '2026-08-04',
      shortStart: '09:00',
      shortEnd: '10:00',
      reason: 'Medical',
    })

    expect(body).toEqual({
      userId,
      type: 'SICK',
      kind: 'HALF_DAY',
      half: 'SECOND',
      startDate: '2026-08-04',
      endDate: '2026-08-04',
      reason: 'Medical',
    })
  })

  it('prefills every editable field from an approved request', () => {
    const request: LeaveRequestDTO = {
      id: 'request-id',
      userId,
      userName: 'Leave User',
      type: 'CASUAL',
      kind: 'SHORT',
      half: null,
      startDate: '2026-08-05',
      endDate: '2026-08-05',
      shortStart: '13:00',
      shortEnd: '14:00',
      totalDays: 0.25,
      isUnpaid: false,
      reason: 'Appointment',
      status: 'APPROVED',
      approverId: 'actor-id',
      approverName: 'HR Actor',
      decidedAt: '2026-08-04T10:00:00.000Z',
      decisionNote: null,
      createdAt: '2026-08-04T10:00:00.000Z',
    }

    expect(initialMarkLeaveForm('2026-08-05', request)).toEqual({
      type: 'CASUAL',
      kind: 'SHORT',
      half: 'FIRST',
      startDate: '2026-08-05',
      endDate: '2026-08-05',
      shortStart: '13:00',
      shortEnd: '14:00',
      reason: 'Appointment',
    })
  })
})
