// @vitest-environment jsdom

import { describe, expect, it, vi } from 'vitest'
import { invalidateMeetingScheduleSaveQueries } from './api'

describe('invalidateMeetingScheduleSaveQueries', () => {
  it('patches the conversations list channel title from the saved schedule', () => {
    const queryClient = {
      invalidateQueries: vi.fn(),
      setQueriesData: vi.fn((_filters, updater) =>
        updater({
          pages: [
            {
              data: [
                { id: 'conversation-1', type: 'CHANNEL', title: 'Old schedule name' },
                { id: 'conversation-2', type: 'CHANNEL', title: 'Other channel' },
              ],
              pagination: { page: 1, limit: 20, total: 2, totalPages: 1 },
            },
          ],
          pageParams: [1],
        }),
      ),
    }

    const next = invalidateMeetingScheduleSaveQueries(queryClient, {
      conversationId: 'conversation-1',
      title: 'New schedule name',
    })

    expect(queryClient.setQueriesData).toHaveBeenCalledWith(
      { queryKey: ['conversations'] },
      expect.any(Function),
    )
    expect(next?.pages[0]?.data[0]?.title).toBe('New schedule name')
    expect(next?.pages[0]?.data[1]?.title).toBe('Other channel')
  })

  it('refreshes schedules, meetings, and conversations after a schedule save', () => {
    const queryClient = { invalidateQueries: vi.fn(), setQueriesData: vi.fn() }

    invalidateMeetingScheduleSaveQueries(queryClient)

    expect(queryClient.invalidateQueries).toHaveBeenCalledWith({ queryKey: ['meeting-schedules'] })
    expect(queryClient.invalidateQueries).toHaveBeenCalledWith({ queryKey: ['meetings'] })
    expect(queryClient.invalidateQueries).toHaveBeenCalledWith({ queryKey: ['conversations'] })
  })
})
