import { describe, expect, it } from 'vitest'
import { canRecordMeetingAudio } from './meeting-workspace-state'

describe('canRecordMeetingAudio', () => {
  it('allows a manager to record audio for a Teams meeting without an existing recording', () => {
    expect(
      canRecordMeetingAudio({
        canManage: true,
        hasRecording: false,
        platform: 'TEAMS',
      }),
    ).toBe(true)
  })

  it('does not replace an existing recording', () => {
    expect(
      canRecordMeetingAudio({
        canManage: true,
        hasRecording: true,
        platform: 'IN_PERSON',
      }),
    ).toBe(false)
  })
})
