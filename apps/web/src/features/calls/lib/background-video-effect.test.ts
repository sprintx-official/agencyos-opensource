import { describe, expect, it, vi } from 'vitest'
import {
  applyBackgroundVideoEffectToLocalCamera,
  applyBackgroundVideoEffectToTrack,
  BACKGROUND_VIDEO_PROCESSOR_NAME,
} from './background-video-effect'
import { getVideoBackgroundOptionId, VIDEO_BACKGROUND_OPTIONS } from './background-video-options'

function loader(
  options: {
    supported?: boolean
    processor?: {
      switchTo: ReturnType<typeof vi.fn>
    }
  } = {},
) {
  const processor = options.processor ?? {
    switchTo: vi.fn(async () => undefined),
  }
  return {
    processor,
    load: vi.fn(async () => ({
      BackgroundProcessor: vi.fn(() => processor),
      supportsBackgroundProcessors: () => options.supported ?? true,
    })),
  }
}

describe('background video effect', () => {
  it('offers three blur strengths', () => {
    const blurOptions = VIDEO_BACKGROUND_OPTIONS.filter(
      (option) => option.preference.mode === 'blur',
    )

    expect(blurOptions.map((option) => option.id)).toEqual(['blur-soft', 'blur', 'blur-max'])
  })

  it('maps stored blur strengths back to their picker options', () => {
    expect(getVideoBackgroundOptionId({ version: 1, mode: 'blur', blurRadius: 12 })).toBe(
      'blur-soft',
    )
    expect(getVideoBackgroundOptionId({ version: 1, mode: 'blur', blurRadius: 24 })).toBe('blur')
    expect(getVideoBackgroundOptionId({ version: 1, mode: 'blur', blurRadius: 36 })).toBe(
      'blur-max',
    )
  })

  it('sets a disabled background processor before enabling blur', async () => {
    const { load, processor } = loader()
    const track = {
      getProcessor: vi.fn(() => undefined),
      setProcessor: vi.fn(async () => undefined),
    }

    await expect(
      applyBackgroundVideoEffectToTrack(track, { mode: 'blur', blurRadius: 24 }, load),
    ).resolves.toEqual({ status: 'enabled' })

    const mod = await load.mock.results[0]!.value
    expect(mod.BackgroundProcessor).toHaveBeenCalledWith(
      { mode: 'disabled' },
      BACKGROUND_VIDEO_PROCESSOR_NAME,
    )
    expect(track.setProcessor).toHaveBeenCalledWith(processor)
    expect(processor.switchTo).toHaveBeenCalledWith({
      mode: 'background-blur',
      blurRadius: 24,
    })
  })

  it('switches an existing background processor off for the none preference', async () => {
    const existing = {
      name: BACKGROUND_VIDEO_PROCESSOR_NAME,
      switchTo: vi.fn(async () => undefined),
    }
    const { load } = loader()
    const track = {
      getProcessor: vi.fn(() => existing),
      setProcessor: vi.fn(async () => undefined),
    }

    await expect(applyBackgroundVideoEffectToTrack(track, { mode: 'none' }, load)).resolves.toEqual(
      {
        status: 'disabled',
      },
    )
    expect(load).not.toHaveBeenCalled()
    expect(existing.switchTo).toHaveBeenCalledWith({ mode: 'disabled' })
  })

  it('skips when the browser does not support background processors', async () => {
    const { load } = loader({ supported: false })
    const track = {
      getProcessor: vi.fn(() => undefined),
      setProcessor: vi.fn(async () => undefined),
    }

    await expect(
      applyBackgroundVideoEffectToTrack(track, { mode: 'blur', blurRadius: 24 }, load),
    ).resolves.toEqual({ status: 'unsupported' })
    expect(track.setProcessor).not.toHaveBeenCalled()
  })

  it('applies the selected effect to the local camera publication in a room', async () => {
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

    await expect(
      applyBackgroundVideoEffectToLocalCamera(
        room,
        'camera',
        { mode: 'blur', blurRadius: 24 },
        load,
      ),
    ).resolves.toEqual({ status: 'enabled' })
    expect(room.localParticipant.getTrackPublication).toHaveBeenCalledWith('camera')
    expect(track.setProcessor).toHaveBeenCalledWith(processor)
  })

  it('restores the raw track when a newly installed processor cannot switch', async () => {
    const processor = {
      switchTo: vi.fn(async () => {
        throw new Error('processor failed')
      }),
    }
    const { load } = loader({ processor })
    const track = {
      getProcessor: vi.fn().mockReturnValueOnce(undefined).mockReturnValue(processor),
      setProcessor: vi.fn(async () => undefined),
      stopProcessor: vi.fn(async () => undefined),
    }

    await expect(
      applyBackgroundVideoEffectToTrack(track, { mode: 'blur', blurRadius: 24 }, load),
    ).resolves.toEqual({ status: 'failed' })
    expect(track.stopProcessor).toHaveBeenCalledOnce()
  })

  it('restores the raw track when switching an existing processor fails', async () => {
    const processor = {
      name: BACKGROUND_VIDEO_PROCESSOR_NAME,
      switchTo: vi.fn(async () => {
        throw new Error('GPU failed')
      }),
    }
    const track = {
      getProcessor: vi.fn(() => processor),
      setProcessor: vi.fn(async () => undefined),
      stopProcessor: vi.fn(async () => undefined),
    }

    await expect(
      applyBackgroundVideoEffectToTrack(track, { mode: 'blur', blurRadius: 24 }),
    ).resolves.toEqual({ status: 'failed' })
    expect(track.stopProcessor).toHaveBeenCalledOnce()
  })

  it('does not leak cleanup failures after processor failure', async () => {
    const processor = {
      name: BACKGROUND_VIDEO_PROCESSOR_NAME,
      switchTo: vi.fn(async () => {
        throw new Error('GPU failed')
      }),
    }
    const track = {
      getProcessor: vi.fn(() => processor),
      setProcessor: vi.fn(async () => undefined),
      stopProcessor: vi.fn(async () => {
        throw new Error('cleanup failed')
      }),
    }

    await expect(
      applyBackgroundVideoEffectToTrack(track, { mode: 'blur', blurRadius: 24 }),
    ).resolves.toEqual({ status: 'failed' })
  })
})
