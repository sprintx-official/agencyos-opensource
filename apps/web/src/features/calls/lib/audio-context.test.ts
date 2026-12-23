import { describe, expect, it, vi } from 'vitest'
import { createOptionalAudioContext, getAudioContextConstructor } from './audio-context'

describe('audio context helpers', () => {
  it('returns null when no browser audio context constructor exists', () => {
    expect(getAudioContextConstructor({})).toBeNull()
    expect(createOptionalAudioContext({})).toBeNull()
  })

  it('uses the webkit fallback constructor when AudioContext is unavailable', () => {
    const WebkitAudioContext = vi.fn()
    const source = { webkitAudioContext: WebkitAudioContext }

    expect(getAudioContextConstructor(source)).toBe(WebkitAudioContext)
  })

  it('returns null when audio context construction is blocked', () => {
    const AudioContext = vi.fn(() => {
      throw new Error('blocked')
    })

    expect(createOptionalAudioContext({ AudioContext })).toBeNull()
  })
})
