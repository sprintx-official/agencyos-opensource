export function getHuddleStartedAtMs(startedAt: string | undefined, fallback: number): number {
  if (!startedAt) return fallback
  const parsed = Date.parse(startedAt)
  return Number.isFinite(parsed) ? parsed : fallback
}
