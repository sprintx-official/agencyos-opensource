const DEFAULT_MAX = 30_000

export function paragraphChunk(text: string, max: number = DEFAULT_MAX): string[] {
  if (text.length <= max) return [text]
  const paragraphs = text.split(/\n\n+/)
  const chunks: string[] = []
  let buf = ''
  for (const p of paragraphs) {
    const candidate = buf ? `${buf}\n\n${p}` : p
    if (candidate.length > max) {
      if (buf) chunks.push(buf)
      // If a single paragraph itself exceeds max, hard-split on the boundary.
      if (p.length > max) {
        for (let i = 0; i < p.length; i += max) {
          chunks.push(p.slice(i, i + max))
        }
        buf = ''
      } else {
        buf = p
      }
    } else {
      buf = candidate
    }
  }
  if (buf) chunks.push(buf)
  return chunks
}

export function countChunks(size: number, max: number = DEFAULT_MAX): number {
  if (size <= 0) return 0
  return Math.ceil(size / max)
}
