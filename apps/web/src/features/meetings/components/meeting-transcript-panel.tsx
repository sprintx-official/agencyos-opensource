import { FileText, LoaderCircle } from 'lucide-react'
import type { MeetingInfo } from '../types'
import { TranscriptBody } from './transcript-body'

export function MeetingTranscriptPanel({
  meeting,
  variant = 'page',
}: {
  meeting: MeetingInfo
  variant?: 'page' | 'huddle'
}) {
  const dark = variant === 'huddle'
  const transcript = meeting.transcript ?? null
  const status = meeting.transcriptStatus ?? 'NONE'

  return (
    <div className="flex min-w-0 flex-col">
      <div
        className={dark ? 'mb-3 flex items-center gap-2' : 'mb-4 flex min-h-10 items-start gap-2.5'}
      >
        <span
          className={
            dark
              ? 'grid size-7 shrink-0 place-items-center rounded-md bg-white/[0.08] text-white/80'
              : 'grid size-8 shrink-0 place-items-center rounded-lg bg-warm text-ink'
          }
        >
          <FileText className="size-4" />
        </span>
        <div>
          <h2
            className={dark ? 'text-sm font-semibold text-white' : 'text-sm font-semibold text-ink'}
          >
            Transcript
          </h2>
          <p className={dark ? 'mt-0.5 text-xs text-white/45' : 'mt-0.5 text-xs text-muted'}>
            {transcript ? 'Auto-generated from the recording' : 'Generated after the recording'}
          </p>
        </div>
      </div>

      {transcript ? (
        <div
          className={
            dark
              ? 'min-h-0 flex-1 overflow-y-auto rounded-lg border border-white/[0.08] bg-black/10 px-3 py-2.5'
              : 'min-h-0 flex-1 overflow-y-auto rounded-lg border border-border bg-warm/10 px-4 py-3'
          }
        >
          <TranscriptBody
            transcript={transcript}
            variant={variant === 'huddle' ? 'dark' : 'light'}
          />
        </div>
      ) : status === 'PROCESSING' ? (
        <div
          className={
            dark
              ? 'flex items-center gap-2 rounded-lg border border-white/[0.08] bg-black/10 px-3 py-3 text-xs text-white/55'
              : 'flex items-center gap-2 rounded-lg border border-border bg-warm/20 px-4 py-3 text-xs text-muted'
          }
        >
          <LoaderCircle className="size-3.5 animate-spin" />
          Transcribing the recording…
        </div>
      ) : status === 'FAILED' ? (
        <div className={dark ? 'text-xs text-red-300' : 'text-xs text-tag-red-text'}>
          <p>Transcript generation failed.</p>
          {meeting.transcriptError && (
            <p className={dark ? 'mt-1 text-white/45' : 'mt-1 text-muted'}>
              {meeting.transcriptError}
            </p>
          )}
        </div>
      ) : (
        <p className={dark ? 'text-xs text-white/40' : 'text-xs text-muted'}>
          No transcript yet. It appears here once the recording finishes processing.
        </p>
      )}
    </div>
  )
}
