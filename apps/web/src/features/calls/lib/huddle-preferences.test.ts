import { afterEach, describe, expect, it, vi } from 'vitest'

describe('huddle preferences storage', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('falls back to memory when browser storage is blocked', async () => {
    vi.resetModules()
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    vi.stubGlobal('window', {
      localStorage: {
        getItem: vi.fn(() => {
          throw new Error('storage blocked')
        }),
        setItem: vi.fn(() => {
          throw new Error('storage blocked')
        }),
        removeItem: vi.fn(() => {
          throw new Error('storage blocked')
        }),
      },
    })

    const {
      getStoredHuddleDevicePreferences,
      getStoredNoiseCancellationEnabled,
      getStoredPushToTalkEnabled,
      getStoredVideoBackgroundPreference,
      setStoredNoiseCancellationEnabled,
      setStoredHuddleDevicePreference,
      setStoredPushToTalkEnabled,
      setStoredVideoBackgroundPreference,
    } = await import('./huddle-preferences')

    setStoredHuddleDevicePreference('audioinput', 'mic-1')
    setStoredHuddleDevicePreference('audiooutput', 'speaker-1')
    setStoredHuddleDevicePreference('videoinput', 'cam-1')
    setStoredPushToTalkEnabled(true)
    setStoredNoiseCancellationEnabled(false)
    setStoredVideoBackgroundPreference({ version: 1, mode: 'blur', blurRadius: 24 })

    expect(getStoredHuddleDevicePreferences()).toEqual({
      mic: 'mic-1',
      speaker: 'speaker-1',
      cam: 'cam-1',
    })
    expect(getStoredPushToTalkEnabled()).toBe(true)
    expect(getStoredNoiseCancellationEnabled()).toBe(false)
    expect(getStoredVideoBackgroundPreference()).toEqual({
      version: 1,
      mode: 'blur',
      blurRadius: 24,
    })
  })

  it('enables noise cancellation by default', async () => {
    vi.resetModules()
    vi.stubGlobal('window', { localStorage: { getItem: vi.fn(() => null), setItem: vi.fn() } })

    const { getStoredNoiseCancellationEnabled } = await import('./huddle-preferences')

    expect(getStoredNoiseCancellationEnabled()).toBe(true)
  })

  it('disables video background effects by default and ignores invalid stored values', async () => {
    vi.resetModules()
    vi.stubGlobal('window', {
      localStorage: {
        getItem: vi.fn(() => '{"mode":"party"}'),
        setItem: vi.fn(),
      },
    })

    const { getStoredVideoBackgroundPreference } = await import('./huddle-preferences')

    expect(getStoredVideoBackgroundPreference()).toEqual({ version: 1, mode: 'none' })
  })

  it('drops a stored image background', async () => {
    vi.resetModules()
    vi.stubGlobal('window', {
      localStorage: {
        getItem: vi.fn(() =>
          JSON.stringify({
            mode: 'image',
            imagePath: '/old-backgrounds/office.webp',
          }),
        ),
        setItem: vi.fn(),
      },
    })

    const { getStoredVideoBackgroundPreference } = await import('./huddle-preferences')

    expect(getStoredVideoBackgroundPreference()).toEqual({ version: 1, mode: 'none' })
  })
})
