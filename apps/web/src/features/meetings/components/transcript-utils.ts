interface TranscriptLine {
  speaker: string | null
  text: string
  timestamp: string | null
}

export const SPEAKER_COLORS = [
  'bg-tag-blue text-tag-blue-text',
  'bg-tag-green text-tag-green-text',
  'bg-tag-amber text-tag-amber-text',
  'bg-tag-purple text-tag-purple-text',
  'bg-tag-red text-tag-red-text',
  'bg-warm text-ink',
]

export function parseTranscript(raw: string): TranscriptLine[] {
  const lines = raw.split('\n')
  const result: TranscriptLine[] = []

  for (const line of lines) {
    if (!line.trim()) continue

    const withTimestamp = line.match(/^(.+?)\s*[([]([\d:]+)[)\]]\s*:\s*(.+)/)
    if (withTimestamp) {
      result.push({
        speaker: withTimestamp[1].trim(),
        timestamp: withTimestamp[2],
        text: withTimestamp[3].trim(),
      })
      continue
    }

    const speakerMatch = line.match(/^([A-Z][^:]{0,49}):\s+(.+)/)
    if (speakerMatch && !speakerMatch[1].includes('.')) {
      result.push({
        speaker: speakerMatch[1].trim(),
        timestamp: null,
        text: speakerMatch[2].trim(),
      })
      continue
    }

    result.push({ speaker: null, timestamp: null, text: line.trim() })
  }

  return result
}

export function getTranscriptSearchQuery(search: string | null | undefined): string {
  return search?.trim().toLowerCase() ?? ''
}

export function getFilteredTranscriptLines(
  lines: TranscriptLine[],
  search: string | null | undefined,
): TranscriptLine[] {
  const searchQuery = getTranscriptSearchQuery(search)
  if (!searchQuery) return lines

  return lines.filter(
    (line) =>
      line.text.toLowerCase().includes(searchQuery) ||
      line.speaker?.toLowerCase().includes(searchQuery),
  )
}
