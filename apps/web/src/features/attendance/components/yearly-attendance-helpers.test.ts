import { describe, expect, it } from 'vitest'
import type { YearlyAttendanceDay } from '@agencyos/types'
import { YEARLY_LEGEND, yearlyDayAppearance, yearlyDayLabel } from './yearly-attendance-helpers'

const day: YearlyAttendanceDay = {
  date: '2026-10-01',
  netMs: 0,
  officeMs: 0,
  remoteMs: 0,
  status: null,
  leaveReason: null,
  scheduled: true,
  state: 'LEAVE',
  expectedStart: null,
  expectedEnd: null,
  record: null,
  notEmployed: false,
  leave: null,
}

describe('yearly calendar markers', () => {
  it.each(['CASUAL', 'SICK', 'ANNUAL', 'OTHER'] as const)(
    'uses the %s color for paid and unpaid half-days',
    (type) => {
      const full = {
        ...day,
        leave: {
          type,
          kind: 'FULL_DAY' as const,
          isUnpaid: false,
          reason: '',
          half: null,
          shortStart: null,
          shortEnd: null,
        },
      }
      for (const isUnpaid of [false, true]) {
        const half = { ...full, leave: { ...full.leave, kind: 'HALF_DAY' as const, isUnpaid } }
        expect(yearlyDayAppearance(half).tone).toBe(yearlyDayAppearance(full).tone)
        expect(yearlyDayAppearance(half).code).toBe('½')
        expect(yearlyDayLabel(half)).toContain(type.toLowerCase())
        if (isUnpaid) expect(yearlyDayLabel(half)).toContain('Unpaid')
      }
    },
  )
  it('uses color alone for late days and A for absent days, including the legend', () => {
    expect(yearlyDayAppearance({ ...day, state: 'LATE' }).code).toBe('')
    expect(yearlyDayAppearance({ ...day, state: 'ABSENT' }).code).toBe('A')
    expect(YEARLY_LEGEND.find((entry) => entry.label === 'Late')?.code).toBe('')
    expect(YEARLY_LEGEND.find((entry) => entry.label === 'Absent')?.code).toBe('A')
  })
})
