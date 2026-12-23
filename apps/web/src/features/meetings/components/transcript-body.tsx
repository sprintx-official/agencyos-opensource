import { useMemo } from 'react'
import {
  getFilteredTranscriptLines,
  getTranscriptSearchQuery,
  parseTranscript,
  SPEAKER_COLORS,
} from './transcript-utils'

interface TranscriptBodyProps {
  transcript: string
  search?: string
  variant?: 'light' | 'dark'
}

export function TranscriptBody({
  transcript,
  search = '',
  variant = 'light',
}: TranscriptBodyProps) {
  const dark = variant === 'dark'
  const parsed = useMemo(() => parseTranscript(transcript), [transcript])
  const speakers = useMemo(
    () => [...new Set(parsed.map((l) => l.speaker).filter(Boolean))] as string[],
    [parsed],
  )
  const speakerColorMap = useMemo(() => {
    const map: Record<string, string> = {}
    speakers.forEach((s, i) => {
      map[s] = SPEAKER_COLORS[i % SPEAKER_COLORS.length]
    })
    return map
  }, [speakers])

  const isStructured = speakers.length > 0
  const searchQuery = getTranscriptSearchQuery(search)
  const filtered = getFilteredTranscriptLines(parsed, search)

  if (!isStructured) {
    return (
      <pre
        className={`text-xs font-mono leading-relaxed whitespace-pre-wrap break-words ${dark ? 'text-white/80' : 'text-ink/80'}`}
      >
        {searchQuery ? filtered.map((l) => l.text).join('\n') : transcript}
      </pre>
    )
  }

  return (
    <div className="space-y-3">
      {filtered.map((line, i) => (
        <div key={i} className="flex gap-3">
          {line.speaker ? (
            <>
              <div className="shrink-0 w-24">
                <span
                  className={`inline-block text-[10px] px-2 py-0.5 rounded-full font-medium ${speakerColorMap[line.speaker]}`}
                >
                  {line.speaker}
                </span>
                {line.timestamp && (
                  <p className={`text-[10px] mt-0.5 pl-2 ${dark ? 'text-white/45' : 'text-muted'}`}>
                    {line.timestamp}
                  </p>
                )}
              </div>
              <p
                className={`text-xs leading-relaxed flex-1 ${dark ? 'text-white/80' : 'text-ink/80'}`}
              >
                {line.text}
              </p>
            </>
          ) : (
            <p
              className={`text-xs leading-relaxed pl-[108px] ${dark ? 'text-white/60' : 'text-ink/60'}`}
            >
              {line.text}
            </p>
          )}
        </div>
      ))}
    </div>
  )
}
