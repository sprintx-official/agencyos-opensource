import { describe, expect, it, vi } from 'vitest'
import { settleCapturedMediaStream, stopMediaStream } from './media-stream-lifecycle'

function createStreamDouble() {
  const tracks = [{ stop: vi.fn() }, { stop: vi.fn() }]
  return {
    stream: {
      getTracks: () => tracks,
    },
    tracks,
  }
}

describe('media stream lifecycle helpers', () => {
  it('stops late streams that resolve after the preview was closed', () => {
    const { stream, tracks } = createStreamDouble()
    const setStream = vi.fn()

    const captured = settleCapturedMediaStream(stream, false, setStream)

    expect(captured).toBeNull()
    expect(setStream).not.toHaveBeenCalled()
    expect(tracks[0].stop).toHaveBeenCalledTimes(1)
    expect(tracks[1].stop).toHaveBeenCalledTimes(1)
  })

  it('keeps active streams and exposes them to the preview UI', () => {
    const { stream, tracks } = createStreamDouble()
    const setStream = vi.fn()

    const captured = settleCapturedMediaStream(stream, true, setStream)

    expect(captured).toBe(stream)
    expect(setStream).toHaveBeenCalledWith(stream)
    expect(tracks[0].stop).not.toHaveBeenCalled()
    expect(tracks[1].stop).not.toHaveBeenCalled()
  })

  it('stops every track during cleanup', () => {
    const { stream, tracks } = createStreamDouble()

    stopMediaStream(stream)

    expect(tracks[0].stop).toHaveBeenCalledTimes(1)
    expect(tracks[1].stop).toHaveBeenCalledTimes(1)
  })
})
