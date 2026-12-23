interface SpeakerTestResult {
  routedToSelectedDevice: boolean
}

interface SpeakerTestAudioContext {
  createOscillator(): OscillatorNode
  createGain(): GainNode
  createMediaStreamDestination(): MediaStreamAudioDestinationNode
  resume?: () => Promise<void>
  close?: () => Promise<void>
}

type SpeakerTestAudioElement = HTMLAudioElement & {
  setSinkId?: (sinkId: string) => Promise<void>
}

interface SpeakerTestOptions {
  deviceId?: string | null
  durationMs?: number
  frequencyHz?: number
  gainValue?: number
  wait?: (durationMs: number) => Promise<void>
  audioContextFactory?: () => SpeakerTestAudioContext
  audioElementFactory?: () => SpeakerTestAudioElement
}

const DEFAULT_DURATION_MS = 550
const DEFAULT_FREQUENCY_HZ = 880
const DEFAULT_GAIN_VALUE = 0.08

function defaultWait(durationMs: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, durationMs))
}

function createDefaultAudioContext(): SpeakerTestAudioContext {
  const AudioContextCtor =
    window.AudioContext ||
    (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!AudioContextCtor) throw new Error('Audio playback is not supported in this browser')
  return new AudioContextCtor()
}

export async function playSpeakerTestTone(
  options: SpeakerTestOptions = {},
): Promise<SpeakerTestResult> {
  const durationMs = options.durationMs ?? DEFAULT_DURATION_MS
  const context = options.audioContextFactory?.() ?? createDefaultAudioContext()
  const audio = options.audioElementFactory?.() ?? new Audio()
  const destination = context.createMediaStreamDestination()
  const oscillator = context.createOscillator()
  const gain = context.createGain()
  const preferredDeviceId = options.deviceId?.trim()
  let routedToSelectedDevice = false
  let oscillatorStarted = false

  oscillator.type = 'sine'
  oscillator.frequency.value = options.frequencyHz ?? DEFAULT_FREQUENCY_HZ
  gain.gain.value = options.gainValue ?? DEFAULT_GAIN_VALUE
  oscillator.connect(gain)
  gain.connect(destination)

  try {
    audio.srcObject = destination.stream
    if (preferredDeviceId && typeof audio.setSinkId === 'function') {
      await audio.setSinkId(preferredDeviceId)
      routedToSelectedDevice = true
    }
    await context.resume?.()
    oscillator.start()
    oscillatorStarted = true
    await audio.play()
    await (options.wait ?? defaultWait)(durationMs)
    return { routedToSelectedDevice }
  } finally {
    if (oscillatorStarted) {
      try {
        oscillator.stop()
      } catch {
        void 0
      }
    }
    audio.pause()
    audio.srcObject = null
    await context.close?.()
  }
}
