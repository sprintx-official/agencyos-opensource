import { describe, expect, it, vi } from 'vitest'
import { playSpeakerTestTone } from './speaker-test'

function createAudioTestDoubles(options: { withSinkId?: boolean; playRejects?: boolean } = {}) {
  const oscillator = {
    frequency: { value: 0 },
    type: '',
    connect: vi.fn(),
    start: vi.fn(),
    stop: vi.fn(),
  }
  const gain = {
    gain: { value: 0 },
    connect: vi.fn(),
  }
  const destination = { stream: { id: 'stream-1' } }
  const context = {
    createOscillator: vi.fn(() => oscillator),
    createGain: vi.fn(() => gain),
    createMediaStreamDestination: vi.fn(() => destination),
    resume: vi.fn(async () => undefined),
    close: vi.fn(async () => undefined),
  }
  const audio = {
    srcObject: null as unknown,
    play: options.playRejects
      ? vi.fn(async () => {
          throw new Error('play failed')
        })
      : vi.fn(async () => undefined),
    pause: vi.fn(),
    ...(options.withSinkId ? { setSinkId: vi.fn(async () => undefined) } : {}),
  }

  return { audio, context, destination, gain, oscillator }
}

describe('speaker test tone', () => {
  it('routes the test tone to the selected output device when the browser supports it', async () => {
    const doubles = createAudioTestDoubles({ withSinkId: true })
    const wait = vi.fn(async () => undefined)

    const result = await playSpeakerTestTone({
      deviceId: 'speaker-1',
      durationMs: 250,
      wait,
      audioContextFactory: () => doubles.context as never,
      audioElementFactory: () => doubles.audio as never,
    })

    expect(result).toEqual({ routedToSelectedDevice: true })
    expect(doubles.audio.setSinkId).toHaveBeenCalledWith('speaker-1')
    expect(doubles.audio.srcObject).toBe(null)
    expect(doubles.audio.play).toHaveBeenCalledOnce()
    expect(doubles.audio.pause).toHaveBeenCalledOnce()
    expect(doubles.context.resume).toHaveBeenCalledOnce()
    expect(doubles.context.close).toHaveBeenCalledOnce()
    expect(doubles.oscillator.frequency.value).toBe(880)
    expect(doubles.oscillator.start).toHaveBeenCalledOnce()
    expect(doubles.oscillator.stop).toHaveBeenCalledOnce()
    expect(wait).toHaveBeenCalledWith(250)
  })

  it('still plays through the browser default output when output routing is unavailable', async () => {
    const doubles = createAudioTestDoubles()

    const result = await playSpeakerTestTone({
      deviceId: 'speaker-1',
      wait: vi.fn(async () => undefined),
      audioContextFactory: () => doubles.context as never,
      audioElementFactory: () => doubles.audio as never,
    })

    expect(result).toEqual({ routedToSelectedDevice: false })
    expect(doubles.audio.play).toHaveBeenCalledOnce()
    expect(doubles.context.close).toHaveBeenCalledOnce()
  })

  it('cleans up audio resources when playback fails', async () => {
    const doubles = createAudioTestDoubles({ withSinkId: true, playRejects: true })

    await expect(
      playSpeakerTestTone({
        deviceId: 'speaker-1',
        wait: vi.fn(async () => undefined),
        audioContextFactory: () => doubles.context as never,
        audioElementFactory: () => doubles.audio as never,
      }),
    ).rejects.toThrow('play failed')

    expect(doubles.audio.pause).toHaveBeenCalledOnce()
    expect(doubles.audio.srcObject).toBe(null)
    expect(doubles.context.close).toHaveBeenCalledOnce()
  })
})
