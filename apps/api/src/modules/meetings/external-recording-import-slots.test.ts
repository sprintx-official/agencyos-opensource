import { beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '../../shared/lib/prisma'
import { claimExternalImportSlot } from './external-recording-import-slots'

const tx = vi.hoisted(() => ({
  $executeRaw: vi.fn(),
  externalMeetingRecording: { count: vi.fn(), updateMany: vi.fn() },
}))
vi.mock('../../shared/lib/prisma', () => ({
  prisma: { $transaction: vi.fn(async (run) => run(tx)) },
}))

beforeEach(() => {
  vi.clearAllMocks()
  tx.externalMeetingRecording.count.mockResolvedValue(0)
  tx.externalMeetingRecording.updateMany.mockResolvedValue({ count: 1 })
})

describe('shared recording import capacity', () => {
  it('serializes slot allocation in a database transaction before counting live imports', async () => {
    expect(await claimExternalImportSlot('attempt', 'lease')).toBe(true)
    expect(prisma.$transaction).toHaveBeenCalledOnce()
    expect(tx.$executeRaw.mock.invocationCallOrder[0]).toBeLessThan(
      tx.externalMeetingRecording.count.mock.invocationCallOrder[0],
    )
    expect(tx.externalMeetingRecording.count).toHaveBeenCalledWith({
      where: { state: 'importing', leaseUntil: { gt: expect.any(Date) }, id: { not: 'attempt' } },
    })
    expect(tx.externalMeetingRecording.updateMany).toHaveBeenCalledWith({
      where: { id: 'attempt', leaseToken: 'lease' },
      data: { state: 'importing', importAttempts: { increment: 1 }, error: null },
    })
  })

  it('leaves attempts untouched when both slots are occupied', async () => {
    tx.externalMeetingRecording.count.mockResolvedValue(2)
    expect(await claimExternalImportSlot('attempt', 'lease')).toBe(false)
    expect(tx.externalMeetingRecording.updateMany).not.toHaveBeenCalled()
  })

  it('does not import after losing the attempt lease', async () => {
    tx.externalMeetingRecording.updateMany.mockResolvedValue({ count: 0 })
    expect(await claimExternalImportSlot('attempt', 'stale-lease')).toBe(false)
  })
})
