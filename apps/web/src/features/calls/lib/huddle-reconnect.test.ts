import { describe, expect, it } from 'vitest'
import {
  HUDDLE_ROOM_DELETED_REASON,
  clearHuddleDisconnectIntentFlags,
  getHuddleConnectionDisplay,
  isHuddleLiveForMediaControls,
  shouldRecoverHuddleDisconnect,
} from './huddle-reconnect'

describe('shouldRecoverHuddleDisconnect', () => {
  it('recovers active calls from ordinary disconnects', () => {
    expect(
      shouldRecoverHuddleDisconnect({
        huddleId: 'huddle-1',
        status: 'live',
      }),
    ).toBe(true)

    expect(
      shouldRecoverHuddleDisconnect({
        huddleId: 'huddle-1',
        status: 'reconnecting',
      }),
    ).toBe(true)
  })

  it('does not recover calls that were intentionally ended or left', () => {
    expect(
      shouldRecoverHuddleDisconnect({
        huddleId: 'huddle-1',
        status: 'live',
        endingForEveryone: true,
      }),
    ).toBe(false)

    expect(
      shouldRecoverHuddleDisconnect({
        huddleId: 'huddle-1',
        status: 'live',
        manualDisconnecting: true,
      }),
    ).toBe(false)
  })

  it('does not recover host-ended, missing, or already-ended calls', () => {
    expect(
      shouldRecoverHuddleDisconnect({
        huddleId: 'huddle-1',
        status: 'live',
        reason: HUDDLE_ROOM_DELETED_REASON,
      }),
    ).toBe(false)

    expect(shouldRecoverHuddleDisconnect({ huddleId: '', status: 'live' })).toBe(false)
    expect(
      shouldRecoverHuddleDisconnect({
        huddleId: 'huddle-1',
        status: 'ended',
      }),
    ).toBe(false)
  })
})

describe('getHuddleConnectionDisplay', () => {
  it('shows clear labels and tones for each connection state', () => {
    expect(getHuddleConnectionDisplay('live')).toEqual({
      label: 'Huddle',
      tone: 'live',
      pulsing: true,
    })
    expect(getHuddleConnectionDisplay('reconnecting')).toEqual({
      label: 'Reconnecting',
      tone: 'reconnecting',
      pulsing: true,
    })
    expect(getHuddleConnectionDisplay('connecting')).toEqual({
      label: 'Connecting',
      tone: 'connecting',
      pulsing: true,
    })
    expect(getHuddleConnectionDisplay('ended')).toEqual({
      label: 'Disconnected',
      tone: 'ended',
      pulsing: false,
    })
  })
})

describe('isHuddleLiveForMediaControls', () => {
  it('allows media controls only while the huddle transport is live', () => {
    expect(isHuddleLiveForMediaControls('live')).toBe(true)
    expect(isHuddleLiveForMediaControls('connecting')).toBe(false)
    expect(isHuddleLiveForMediaControls('reconnecting')).toBe(false)
    expect(isHuddleLiveForMediaControls('ended')).toBe(false)
    expect(isHuddleLiveForMediaControls(null)).toBe(false)
  })
})

describe('clearHuddleDisconnectIntentFlags', () => {
  it('clears both disconnect intent flags after a failed end-for-everyone attempt', () => {
    expect(clearHuddleDisconnectIntentFlags()).toEqual({
      endingForEveryone: false,
      manualDisconnecting: false,
    })
  })
})
