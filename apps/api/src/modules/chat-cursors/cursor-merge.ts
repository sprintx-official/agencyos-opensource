export interface CursorSeqs {
  deliveredSeq: number
  readSeq: number
}

export function mergeCursor(
  current: CursorSeqs,
  input: { deliveredSeq?: number; readSeq?: number },
  cap: number,
): CursorSeqs | null {
  const readSeq = Math.max(current.readSeq, Math.min(input.readSeq ?? 0, cap))
  const deliveredSeq = Math.max(
    current.deliveredSeq,
    readSeq,
    Math.min(input.deliveredSeq ?? 0, cap),
  )
  if (readSeq === current.readSeq && deliveredSeq === current.deliveredSeq) return null
  return { deliveredSeq, readSeq }
}
