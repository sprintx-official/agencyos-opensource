import type { KrispNoiseFilterProcessor } from '@livekit/krisp-noise-filter'

type KrispProcessor = KrispNoiseFilterProcessor

interface KrispNoiseFilterModule {
  isKrispNoiseFilterSupported: () => boolean
  KrispNoiseFilter: () => KrispProcessor
}

interface LocalAudioTrackLike {
  getProcessor: () => unknown
  setProcessor: (processor: KrispProcessor) => Promise<void>
}

interface RoomWithLocalMic<TSource> {
  localParticipant: {
    getTrackPublication: (source: TSource) => { track?: unknown } | undefined
  }
}

type KrispNoiseFilterStatus = 'enabled' | 'disabled' | 'unsupported' | 'skipped' | 'failed'

interface KrispNoiseFilterResult {
  status: KrispNoiseFilterStatus
}

type KrispNoiseFilterLoader = () => Promise<KrispNoiseFilterModule>

const KRISP_PROCESSOR_NAME = 'livekit-noise-filter'

function isKrispProcessor(processor: unknown): processor is KrispProcessor {
  return (
    typeof processor === 'object' &&
    processor !== null &&
    (processor as { name?: unknown }).name === KRISP_PROCESSOR_NAME &&
    typeof (processor as { setEnabled?: unknown }).setEnabled === 'function'
  )
}

async function loadKrispNoiseFilter(): Promise<KrispNoiseFilterModule> {
  return import('@livekit/krisp-noise-filter')
}

export async function applyKrispNoiseFilterToTrack(
  track: LocalAudioTrackLike | null | undefined,
  enabled: boolean,
  load: KrispNoiseFilterLoader = loadKrispNoiseFilter,
): Promise<KrispNoiseFilterResult> {
  if (!track) return { status: 'skipped' }

  const currentProcessor = track.getProcessor()
  if (isKrispProcessor(currentProcessor)) {
    await currentProcessor.setEnabled(enabled)
    return { status: enabled ? 'enabled' : 'disabled' }
  }
  if (!enabled || currentProcessor) return { status: 'skipped' }

  try {
    const mod = await load()
    if (!mod.isKrispNoiseFilterSupported()) return { status: 'unsupported' }
    const processor = mod.KrispNoiseFilter()
    await track.setProcessor(processor)
    await processor.setEnabled(true)
    return { status: 'enabled' }
  } catch {
    return { status: 'failed' }
  }
}

export async function applyKrispNoiseFilterToLocalMic<TSource>(
  room: RoomWithLocalMic<TSource> | null | undefined,
  microphoneSource: TSource,
  enabled: boolean,
  load?: KrispNoiseFilterLoader,
): Promise<KrispNoiseFilterResult> {
  const track = room?.localParticipant.getTrackPublication(microphoneSource)?.track as
    | LocalAudioTrackLike
    | null
    | undefined
  return applyKrispNoiseFilterToTrack(track, enabled, load)
}
