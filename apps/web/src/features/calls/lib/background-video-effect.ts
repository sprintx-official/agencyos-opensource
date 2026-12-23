import type { BackgroundProcessorWrapper } from '@livekit/track-processors'
import type { VideoBackgroundProcessorPreference } from './background-video-options'

type BackgroundVideoEffectStatus = 'enabled' | 'disabled' | 'unsupported' | 'skipped' | 'failed'

export interface BackgroundVideoEffectResult {
  status: BackgroundVideoEffectStatus
}

interface BackgroundVideoEffectModule {
  BackgroundProcessor: (options: { mode: 'disabled' }, name?: string) => BackgroundProcessorWrapper
  supportsBackgroundProcessors: () => boolean
}

interface LocalVideoTrackLike {
  getProcessor: () => unknown
  setProcessor: (processor: BackgroundProcessorWrapper) => Promise<void>
  stopProcessor?: () => Promise<void>
}

interface RoomWithLocalCamera<TSource> {
  localParticipant: {
    getTrackPublication: (source: TSource) => { track?: unknown } | undefined
  }
}

type BackgroundVideoEffectLoader = () => Promise<BackgroundVideoEffectModule>

export const BACKGROUND_VIDEO_PROCESSOR_NAME = 'agencyos-background-processor'

async function loadBackgroundVideoEffect(): Promise<BackgroundVideoEffectModule> {
  return import('@livekit/track-processors')
}

function isBackgroundProcessor(processor: unknown): processor is BackgroundProcessorWrapper {
  return (
    typeof processor === 'object' &&
    processor !== null &&
    (processor as { name?: unknown }).name === BACKGROUND_VIDEO_PROCESSOR_NAME &&
    typeof (processor as { switchTo?: unknown }).switchTo === 'function'
  )
}

function toProcessorOptions(preference: VideoBackgroundProcessorPreference) {
  if (preference.mode === 'none') return { mode: 'disabled' as const }
  return {
    mode: 'background-blur' as const,
    blurRadius: preference.blurRadius,
  }
}

async function restoreRawTrack(track: LocalVideoTrackLike): Promise<void> {
  try {
    if (track.stopProcessor) {
      await track.stopProcessor()
      return
    }
    const processor = track.getProcessor()
    if (isBackgroundProcessor(processor)) {
      await processor.switchTo({ mode: 'disabled' })
    }
  } catch {
    return
  }
}

export async function applyBackgroundVideoEffectToTrack(
  track: LocalVideoTrackLike | null | undefined,
  preference: VideoBackgroundProcessorPreference,
  load: BackgroundVideoEffectLoader = loadBackgroundVideoEffect,
): Promise<BackgroundVideoEffectResult> {
  if (!track) return { status: 'skipped' }

  try {
    const currentProcessor = track.getProcessor()
    if (isBackgroundProcessor(currentProcessor)) {
      await currentProcessor.switchTo(toProcessorOptions(preference))
      return { status: preference.mode === 'none' ? 'disabled' : 'enabled' }
    }

    if (preference.mode === 'none' || currentProcessor) return { status: 'skipped' }

    const mod = await load()
    if (!mod.supportsBackgroundProcessors()) return { status: 'unsupported' }
    const processor = mod.BackgroundProcessor({ mode: 'disabled' }, BACKGROUND_VIDEO_PROCESSOR_NAME)
    await track.setProcessor(processor)
    await processor.switchTo(toProcessorOptions(preference))
    return { status: 'enabled' }
  } catch {
    await restoreRawTrack(track)
    return { status: 'failed' }
  }
}

export async function applyBackgroundVideoEffectToLocalCamera<TSource>(
  room: RoomWithLocalCamera<TSource> | null | undefined,
  cameraSource: TSource,
  preference: VideoBackgroundProcessorPreference,
  load?: BackgroundVideoEffectLoader,
): Promise<BackgroundVideoEffectResult> {
  const track = room?.localParticipant.getTrackPublication(cameraSource)?.track as
    | LocalVideoTrackLike
    | null
    | undefined
  return applyBackgroundVideoEffectToTrack(track, preference, load)
}
