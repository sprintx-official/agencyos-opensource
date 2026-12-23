import { buildWaveformPeaks } from './voice-message-player-utils'

const WAVEFORM_BARS = 64

type AudioContextWindow = Window & typeof globalThis & { webkitAudioContext?: typeof AudioContext }

export interface PreparedVoiceNote {
  file: File
  durationMs?: number
  waveform?: number[]
}

export function voiceFileName(mimeType: string, now = Date.now()): string {
  return `voice-${now}.${mimeType.startsWith('audio/mp4') ? 'm4a' : 'webm'}`
}

export async function prepareVoiceNote(blob: Blob): Promise<PreparedVoiceNote> {
  const file = new File([blob], voiceFileName(blob.type), { type: blob.type })
  const AudioContextCtor = window.AudioContext || (window as AudioContextWindow).webkitAudioContext
  if (!AudioContextCtor) return { file }
  const context = new AudioContextCtor()
  try {
    const decoded = await context.decodeAudioData(await blob.arrayBuffer())
    return {
      file,
      durationMs: Math.round(decoded.duration * 1000),
      waveform: buildWaveformPeaks(decoded.getChannelData(0), WAVEFORM_BARS).map(
        (peak) => Math.round(peak * 100) / 100,
      ),
    }
  } catch {
    return { file }
  } finally {
    void context.close()
  }
}
