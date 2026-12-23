type AudioContextSource = {
  AudioContext?: unknown
  webkitAudioContext?: unknown
}

type BrowserAudioContextConstructor = new () => AudioContext

export function getAudioContextConstructor(
  source: AudioContextSource = globalThis as AudioContextSource,
): BrowserAudioContextConstructor | null {
  const ctor = source.AudioContext ?? source.webkitAudioContext
  return typeof ctor === 'function' ? (ctor as BrowserAudioContextConstructor) : null
}

export function createOptionalAudioContext(
  source: AudioContextSource = globalThis as AudioContextSource,
): AudioContext | null {
  const ctor = getAudioContextConstructor(source)
  if (!ctor) return null

  try {
    return new ctor()
  } catch {
    return null
  }
}
