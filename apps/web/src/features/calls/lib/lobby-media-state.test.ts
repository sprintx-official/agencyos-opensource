import { describe, expect, it } from 'vitest'
import { getLobbyMediaFallbackLabel } from './lobby-media-state'

describe('lobby media fallback labels', () => {
  it('shows camera off when camera preview is intentionally disabled', () => {
    expect(
      getLobbyMediaFallbackLabel({
        camOn: false,
        micOn: true,
        hasCamera: true,
        hasMicrophone: true,
        mediaErrorName: null,
      }),
    ).toBe('Camera off')
  })

  it('distinguishes missing camera hardware from permission failures', () => {
    expect(
      getLobbyMediaFallbackLabel({
        camOn: true,
        micOn: false,
        hasCamera: false,
        hasMicrophone: true,
        mediaErrorName: null,
      }),
    ).toBe('No camera found')
  })

  it('names the blocked device when only the microphone was requested', () => {
    expect(
      getLobbyMediaFallbackLabel({
        camOn: false,
        micOn: true,
        hasCamera: true,
        hasMicrophone: true,
        mediaErrorName: 'NotAllowedError',
      }),
    ).toBe('Microphone blocked')
  })

  it('names both devices when camera and microphone permissions can block preview', () => {
    expect(
      getLobbyMediaFallbackLabel({
        camOn: true,
        micOn: true,
        hasCamera: true,
        hasMicrophone: true,
        mediaErrorName: 'NotAllowedError',
      }),
    ).toBe('Camera or mic blocked')
  })

  it('shows unsupported browser media capture clearly', () => {
    expect(
      getLobbyMediaFallbackLabel({
        camOn: true,
        micOn: true,
        hasCamera: true,
        hasMicrophone: true,
        mediaErrorName: 'unsupported',
      }),
    ).toBe('Media capture unsupported')
  })
})
