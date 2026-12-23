import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createHoliday, updateHoliday } from '../holidays.service'
const mocks = vi.hoisted(() => ({
  user: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  audit: vi.fn(),
}))
vi.mock('../../../shared/lib/prisma', () => ({
  prisma: {
    $transaction: async (callback: (tx: unknown) => unknown) =>
      callback({
        user: { findMany: mocks.user },
        holiday: { create: mocks.create, update: mocks.update },
        activityLog: { create: mocks.audit },
      }),
  },
}))
beforeEach(() => {
  vi.clearAllMocks()
  mocks.user.mockResolvedValue([{ id: 'u1', deletedAt: null }])
  mocks.create.mockResolvedValue({ id: 'h1', name: 'Tour' })
  mocks.update.mockResolvedValue({ id: 'h1', name: 'Tour' })
})
describe('holiday persistence', () => {
  it('persists a selected half holiday and audits the operation', async () => {
    await createHoliday({ name: 'Tour', date: '2026-11-02', days: 0.5, userIds: ['u1'] }, 'hr')
    expect(mocks.create.mock.calls[0][0].data).toMatchObject({
      name: 'Tour',
      days: 0.5,
      userIds: ['u1'],
      createdById: 'hr',
    })
    expect(mocks.audit.mock.calls[0][0].data.userId).toBe('hr')
  })
  it('does not reset omitted fields on legacy holiday edits', async () => {
    await updateHoliday('h1', { name: 'Tour', date: '2026-11-02' }, 'hr')
    expect(mocks.update.mock.calls[0][0].data).not.toHaveProperty('days')
    expect(mocks.update.mock.calls[0][0].data).not.toHaveProperty('userIds')
  })
  it('never writes a holiday granting client or missing identities time off', async () => {
    mocks.user.mockResolvedValue([])
    await expect(
      createHoliday({ name: 'Tour', date: '2026-11-02', days: 1, userIds: ['client'] }, 'hr'),
    ).rejects.toThrow('existing team members')
    expect(mocks.create).not.toHaveBeenCalled()
  })
})
