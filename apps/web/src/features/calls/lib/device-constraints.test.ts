import { describe, expect, it } from 'vitest'
import {
  createHuddleRoomOptions,
  createPreviewMediaConstraints,
  hasRequestedMedia,
  preferredAudioDeviceConstraint,
  preferredMediaDeviceConstraint,
} from './device-constraints'

describe('device media constraints', () => {
  it('treats saved device ids as preferences instead of exact requirements', () => {
    expect(preferredMediaDeviceConstraint('mic-1')).toEqual({ deviceId: 'mic-1' })
    expect(preferredMediaDeviceConstraint(' cam-1 ')).toEqual({ deviceId: 'cam-1' })
  })

  it('falls back to the browser default device when no preference exists', () => {
    expect(preferredMediaDeviceConstraint('')).toBe(true)
    expect(preferredMediaDeviceConstraint(null)).toBe(true)
  })

  it('adds browser voice cleanup constraints to microphone capture', () => {
    expect(preferredAudioDeviceConstraint('mic-1')).toEqual({
      deviceId: 'mic-1',
      noiseSuppression: true,
      echoCancellation: true,
      autoGainControl: true,
      voiceIsolation: true,
    })
    expect(preferredAudioDeviceConstraint(null)).toEqual({
      noiseSuppression: true,
      echoCancellation: true,
      autoGainControl: true,
      voiceIsolation: true,
    })
  })

  it('builds preview constraints only for enabled media', () => {
    expect(
      createPreviewMediaConstraints({
        micOn: true,
        camOn: false,
        selected: { mic: 'mic-1', cam: 'cam-1' },
      }),
    ).toEqual({
      audio: {
        deviceId: 'mic-1',
        noiseSuppression: true,
        echoCancellation: true,
        autoGainControl: true,
        voiceIsolation: true,
      },
      video: false,
    })

    expect(
      createPreviewMediaConstraints({
        micOn: false,
        camOn: true,
        selected: { mic: 'mic-1', cam: 'cam-1' },
      }),
    ).toEqual({
      audio: false,
      video: { deviceId: 'cam-1' },
    })
  })

  it('detects when the lobby does not need to request any media', () => {
    expect(hasRequestedMedia({ audio: false, video: false })).toBe(false)
    expect(hasRequestedMedia({ audio: true, video: false })).toBe(true)
    expect(hasRequestedMedia({ audio: false, video: { deviceId: 'cam-1' } })).toBe(true)
  })

  it('uses speech-optimized LiveKit room defaults for calls', () => {
    expect(createHuddleRoomOptions('mic-1')).toEqual({
      audioCaptureDefaults: {
        deviceId: 'mic-1',
        noiseSuppression: true,
        echoCancellation: true,
        autoGainControl: true,
        voiceIsolation: true,
      },
      publishDefaults: {
        audioPreset: { maxBitrate: 24_000 },
        dtx: true,
        red: true,
        forceStereo: false,
      },
    })
  })
})
