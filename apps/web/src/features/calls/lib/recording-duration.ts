export function formatRecordingDuration(seconds: number): string | null {
  if (!Number.isFinite(seconds) || seconds < 0) return null

  const totalSeconds = Math.round(seconds)
  const minutes = Math.floor(totalSeconds / 60)
  const remainingSeconds = totalSeconds % 60
  return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`
}
