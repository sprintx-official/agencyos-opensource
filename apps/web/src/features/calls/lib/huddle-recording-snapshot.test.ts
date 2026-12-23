import { describe, expect, it } from 'vitest'
import {
  canShowRecordingControl,
  canStopRecordingForUser,
  recordingStateFromSnapshot,
} from './huddle-recording-snapshot'

describe('huddle recording snapshots', () => {
  it('hydrates idle state when the server has no recording snapshot', () => {
    expect(recordingStateFromSnapshot(null)).toEqual({ status: 'idle' })
  })

  it('hydrates active recording state for late joiners', () => {
    expect(
      recordingStateFromSnapshot({
        status: 'recording',
        meetingId: 'meeting-1',
        startedById: 'user-1',
        meetingOwnerId: 'owner-1',
        stoppable: false,
      }),
    ).toEqual({
      status: 'recording',
      meetingId: 'meeting-1',
      startedById: 'user-1',
      meetingOwnerId: 'owner-1',
      stoppable: false,
      startedAt: null,
    })
  })

  it('hydrates the server-provided recording start time so every tab agrees', () => {
    const startedAt = '2026-06-15T12:00:04.000Z'
    expect(
      recordingStateFromSnapshot({ status: 'recording', meetingId: 'meeting-1', startedAt }),
    ).toMatchObject({ startedAt: Date.parse(startedAt) })
    expect(
      recordingStateFromSnapshot({
        status: 'recording',
        meetingId: 'meeting-1',
        startedAt: 'not-a-date',
      }),
    ).toMatchObject({ startedAt: null })
  })

  it('hydrates ready recording state for calls that remain open after finalization', () => {
    expect(recordingStateFromSnapshot({ status: 'ready', meetingId: 'meeting-1' })).toEqual({
      status: 'ready',
      meetingId: 'meeting-1',
    })
  })

  it('treats a missing recording owner as null and defaults to stoppable', () => {
    expect(recordingStateFromSnapshot({ status: 'recording', meetingId: 'meeting-1' })).toEqual({
      status: 'recording',
      meetingId: 'meeting-1',
      startedById: undefined,
      meetingOwnerId: null,
      stoppable: true,
      startedAt: null,
    })
  })

  it('ignores malformed recording snapshots from stale clients or rolling deploys', () => {
    expect(recordingStateFromSnapshot({ status: 'ready' } as never)).toEqual({ status: 'idle' })
    expect(
      recordingStateFromSnapshot({ status: 'processing', meetingId: 'meeting-1' } as never),
    ).toEqual({ status: 'idle' })
    expect(recordingStateFromSnapshot('recording' as never)).toEqual({ status: 'idle' })
  })

  it('grants stop to HR, an admin, or the meeting owner only', () => {
    expect(canStopRecordingForUser({ userId: 'hr-1', role: 'HR', meetingOwnerId: 'owner-1' })).toBe(
      true,
    )
    expect(
      canStopRecordingForUser({ userId: 'admin-1', role: 'OWNER', meetingOwnerId: 'owner-1' }),
    ).toBe(true)
    expect(
      canStopRecordingForUser({ userId: 'owner-1', role: 'BUILDER', meetingOwnerId: 'owner-1' }),
    ).toBe(true)
    expect(
      canStopRecordingForUser({ userId: 'user-2', role: 'BUILDER', meetingOwnerId: 'owner-1' }),
    ).toBe(false)
    expect(
      canStopRecordingForUser({ userId: 'user-2', role: 'BUILDER', meetingOwnerId: null }),
    ).toBe(false)
  })

  it('denies stop for everyone when the recording is not stoppable', () => {
    expect(
      canStopRecordingForUser({
        userId: 'admin-1',
        role: 'OWNER',
        meetingOwnerId: 'owner-1',
        stoppable: false,
      }),
    ).toBe(false)
    expect(
      canStopRecordingForUser({
        userId: 'owner-1',
        role: 'BUILDER',
        meetingOwnerId: 'owner-1',
        stoppable: false,
      }),
    ).toBe(false)
    expect(
      canStopRecordingForUser({
        userId: 'owner-1',
        role: 'HR',
        meetingOwnerId: 'owner-1',
        stoppable: true,
      }),
    ).toBe(true)
  })

  it('hides the record control while a recording is processing or ready', () => {
    expect(
      canShowRecordingControl({
        recordingStatus: 'processing',
        isHuddleStarter: true,
        isAdmin: false,
        canStop: false,
      }),
    ).toBe(false)
    expect(
      canShowRecordingControl({
        recordingStatus: 'ready',
        isHuddleStarter: false,
        isAdmin: true,
        canStop: true,
      }),
    ).toBe(false)
  })

  it('shows the stop control while recording only for users allowed to stop', () => {
    expect(
      canShowRecordingControl({
        recordingStatus: 'recording',
        isHuddleStarter: true,
        isAdmin: false,
        canStop: false,
      }),
    ).toBe(false)
    expect(
      canShowRecordingControl({
        recordingStatus: 'recording',
        isHuddleStarter: false,
        isAdmin: false,
        canStop: true,
      }),
    ).toBe(true)
  })

  it('shows the start control to the starter or an admin while idle', () => {
    expect(
      canShowRecordingControl({
        recordingStatus: 'idle',
        isHuddleStarter: true,
        isAdmin: false,
        canStop: false,
      }),
    ).toBe(true)
    expect(
      canShowRecordingControl({
        recordingStatus: 'idle',
        isHuddleStarter: false,
        isAdmin: false,
        canStop: false,
      }),
    ).toBe(false)
  })
})
