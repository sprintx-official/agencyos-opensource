export function formatAudioTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00'
  const wholeSeconds = Math.floor(seconds)
  const minutes = Math.floor(wholeSeconds / 60)
  return `${minutes}:${String(wholeSeconds % 60).padStart(2, '0')}`
}

export function audioProgressPercent(currentTime: number, duration: number): number {
  if (!Number.isFinite(duration) || duration <= 0 || !Number.isFinite(currentTime)) return 0
  return Math.min(100, Math.max(0, (currentTime / duration) * 100))
}

export function buildWaveformPeaks(samples: Float32Array, barCount: number): number[] {
  if (samples.length === 0 || barCount <= 0) return []
  const bucketSize = Math.ceil(samples.length / barCount)
  const peaks = Array.from({ length: barCount }, (_, bucket) => {
    const start = bucket * bucketSize
    const end = Math.min(start + bucketSize, samples.length)
    let peak = 0
    for (let index = start; index < end; index += 1) {
      peak = Math.max(peak, Math.abs(samples[index] ?? 0))
    }
    return peak
  })
  const highestPeak = Math.max(...peaks)
  if (highestPeak === 0) return peaks
  return peaks.map((peak) => peak / highestPeak)
}
