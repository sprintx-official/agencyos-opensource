import { describe, expect, it, vi } from 'vitest'
import { applyKrispNoiseFilterToLocalMic, applyKrispNoiseFilterToTrack } from './krisp-noise-filter'

function loader(
  options: {
    supported?: boolean
    processor?: { name: string; setEnabled: ReturnType<typeof vi.fn> }
  } = {},
) {
  const processor = options.processor ?? {
    name: 'livekit-noise-filter',
    setEnabled: vi.fn(async () => undefined),
  }
  return {
    processor,
    load: vi.fn(async () => ({
      isKrispNoiseFilterSupported: () => options.supported ?? true,
      KrispNoiseFilter: () => processor,
    })),
  }
}

describe('Krisp noise filter', () => {
  it('sets the Krisp processor on an unprocessed local audio track', async () => {
    const { load, processor } = loader()
    const track = {
      getProcessor: vi.fn(() => undefined),
      setProcessor: vi.fn(async () => undefined),
    }

    await expect(applyKrispNoiseFilterToTrack(track, true, load)).resolves.toEqual({
      status: 'enabled',
    })
    expect(track.setProcessor).toHaveBeenCalledWith(processor)
    expect(processor.setEnabled).toHaveBeenCalledWith(true)
  })

  it('reuses an existing Krisp processor when toggling the filter', async () => {
    const existing = {
      name: 'livekit-noise-filter',
      setEnabled: vi.fn(async () => undefined),
    }
    const { load } = loader()
    const track = {
      getProcessor: vi.fn(() => existing),
      setProcessor: vi.fn(async () => undefined),
    }

    await expect(applyKrispNoiseFilterToTrack(track, false, load)).resolves.toEqual({
      status: 'disabled',
    })
    expect(load).not.toHaveBeenCalled()
    expect(track.setProcessor).not.toHaveBeenCalled()
    expect(existing.setEnabled).toHaveBeenCalledWith(false)
  })

  it('skips Krisp when the current browser does not support it', async () => {
    const { load } = loader({ supported: false })
    const track = {
      getProcessor: vi.fn(() => undefined),
      setProcessor: vi.fn(async () => undefined),
    }

    await expect(applyKrispNoiseFilterToTrack(track, true, load)).resolves.toEqual({
      status: 'unsupported',
    })
    expect(track.setProcessor).not.toHaveBeenCalled()
  })

  it('applies Krisp to the local microphone publication in a room', async () => {
    const { load, processor } = loader()
    const track = {
      getProcessor: vi.fn(() => undefined),
      setProcessor: vi.fn(async () => undefined),
    }
    const room = {
      localParticipant: {
        getTrackPublication: vi.fn(() => ({ track })),
      },
    }

    await expect(applyKrispNoiseFilterToLocalMic(room, 'microphone', true, load)).resolves.toEqual({
      status: 'enabled',
    })
    expect(room.localParticipant.getTrackPublication).toHaveBeenCalledWith('microphone')
    expect(track.setProcessor).toHaveBeenCalledWith(processor)
  })
})
