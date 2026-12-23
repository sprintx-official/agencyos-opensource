import { describe, expect, it, vi } from 'vitest'
import { refreshMeetingQueriesFromNotification } from './meeting-notification-refresh'

describe('refreshMeetingQueriesFromNotification', () => {
  it('invalidates meeting list, detail, and recording URL queries for meeting notifications', () => {
    const queryClient = { invalidateQueries: vi.fn() }

    const refreshed = refreshMeetingQueriesFromNotification(queryClient, {
      meetingId: 'meeting-1',
    })

    expect(refreshed).toBe(true)
    expect(queryClient.invalidateQueries).toHaveBeenCalledWith({ queryKey: ['meetings'] })
    expect(queryClient.invalidateQueries).toHaveBeenCalledWith({
      queryKey: ['meetings', 'meeting-1'],
    })
    expect(queryClient.invalidateQueries).toHaveBeenCalledWith({
      queryKey: ['meeting-recording-url', 'meeting-1'],
    })
  })

  it('ignores notifications without a meeting id', () => {
    const queryClient = { invalidateQueries: vi.fn() }

    const refreshed = refreshMeetingQueriesFromNotification(queryClient, {})

    expect(refreshed).toBe(false)
    expect(queryClient.invalidateQueries).not.toHaveBeenCalled()
  })
})
