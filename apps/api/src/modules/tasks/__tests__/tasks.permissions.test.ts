import { describe, expect, it } from 'vitest'
import { canWriteTask } from '../tasks.helpers'

describe('task write permissions', () => {
  it.each(['BUILDER', 'TEAM_LEAD', 'HR'])(
    '%s can write an accessible task assigned to another user',
    async (role) => {
      await expect(
        canWriteTask({ userId: 'member-1', role }, { assignedToId: 'assignee-1' }),
      ).resolves.toBe(true)
    },
  )

  it('keeps client task access read-only', async () => {
    await expect(
      canWriteTask({ userId: 'client-1', role: 'CLIENT' }, { assignedToId: 'client-1' }),
    ).resolves.toBe(false)
  })
})
