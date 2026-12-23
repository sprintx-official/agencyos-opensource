import { describe, it, expect } from 'vitest'
import { aggregate } from '../attendance.aggregate'

const t = (s: string) => new Date(`2026-05-11T${s}:00.000Z`)

describe('aggregate', () => {
  it('returns zeros for an empty record', () => {
    expect(aggregate({ segments: [], breaks: [] })).toEqual({
      netMs: 0,
      breakMs: 0,
      officeMs: 0,
      remoteMs: 0,
    })
  })

  it('sums one closed office segment', () => {
    const r = aggregate({
      segments: [{ location: 'OFFICE', startedAt: t('09:00'), endedAt: t('11:00') }],
      breaks: [],
    })
    expect(r.netMs).toBe(2 * 60 * 60 * 1000)
    expect(r.officeMs).toBe(2 * 60 * 60 * 1000)
    expect(r.remoteMs).toBe(0)
    expect(r.breakMs).toBe(0)
  })

  it('splits totals by location across multiple segments', () => {
    const r = aggregate({
      segments: [
        { location: 'OFFICE', startedAt: t('09:00'), endedAt: t('11:00') },
        { location: 'REMOTE', startedAt: t('11:30'), endedAt: t('13:00') },
      ],
      breaks: [{ startedAt: t('11:00'), endedAt: t('11:30') }],
    })
    expect(r.officeMs).toBe(2 * 60 * 60 * 1000)
    expect(r.remoteMs).toBe(90 * 60 * 1000)
    expect(r.breakMs).toBe(30 * 60 * 1000)
    expect(r.netMs).toBe(r.officeMs + r.remoteMs)
  })

  it('ignores open segments and open breaks', () => {
    const r = aggregate({
      segments: [
        { location: 'OFFICE', startedAt: t('09:00'), endedAt: t('11:00') },
        { location: 'REMOTE', startedAt: t('11:30'), endedAt: null },
      ],
      breaks: [
        { startedAt: t('11:00'), endedAt: t('11:30') },
        { startedAt: t('13:00'), endedAt: null },
      ],
    })
    expect(r.officeMs).toBe(2 * 60 * 60 * 1000)
    expect(r.remoteMs).toBe(0)
    expect(r.breakMs).toBe(30 * 60 * 1000)
    expect(r.netMs).toBe(2 * 60 * 60 * 1000)
  })
})
