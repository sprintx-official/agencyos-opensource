export function canJoinCalendarMeetingHuddle(
  item: {
    source: string
    scheduleId?: string | null
    startTime: string
    endTime: string | null
  },
  now = new Date(),
): boolean {
  if (item.source !== 'meeting' || !item.scheduleId || !item.endTime) return false
  const start = new Date(item.startTime)
  const end = new Date(item.endTime)
  if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime())) return false
  const earlyJoinMs = 15 * 60 * 1000
  return now.getTime() >= start.getTime() - earlyJoinMs && now.getTime() <= end.getTime()
}
