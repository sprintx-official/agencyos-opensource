import type { AttendanceLocation } from '@prisma/client'

interface AggregateSegmentInput {
  location: AttendanceLocation
  startedAt: Date
  endedAt: Date | null
}

interface AggregateBreakInput {
  startedAt: Date
  endedAt: Date | null
}

interface AggregateInput {
  segments: AggregateSegmentInput[]
  breaks: AggregateBreakInput[]
}

interface AggregateResult {
  netMs: number
  breakMs: number
  officeMs: number
  remoteMs: number
}

export function aggregate(input: AggregateInput): AggregateResult {
  let officeMs = 0
  let remoteMs = 0
  for (const s of input.segments) {
    if (!s.endedAt) continue
    const ms = s.endedAt.getTime() - s.startedAt.getTime()
    if (ms <= 0) continue
    if (s.location === 'OFFICE') officeMs += ms
    else remoteMs += ms
  }
  let breakMs = 0
  for (const b of input.breaks) {
    if (!b.endedAt) continue
    const ms = b.endedAt.getTime() - b.startedAt.getTime()
    if (ms > 0) breakMs += ms
  }
  return { netMs: officeMs + remoteMs, breakMs, officeMs, remoteMs }
}
