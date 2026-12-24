import { useEffect, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { extractErrorMessage } from '@/shared/lib/api'
import { generateMeetingTranscript, saveMeetingTranscript } from '../api'
import type { MeetingInfo } from '../types'
import { TranscriptBody } from './transcript-body'

interface CompletedTranscriptEditorProps {
  meeting: MeetingInfo
  canManage: boolean
  initialEditing?: boolean
  onSaved: () => void
}

export function CompletedTranscriptEditor({
  meeting,
  canManage,
  initialEditing = false,
  onSaved,
}: CompletedTranscriptEditorProps) {
  const queryClient = useQueryClient()
  const [editing, setEditing] = useState(initialEditing)
  const [search, setSearch] = useState('')
  const [transcript, setTranscript] = useState(meeting.transcript ?? '')
  const [keyOutcomes, setKeyOutcomes] = useState(meeting.keyOutcomes ?? '')

  useEffect(() => {
    setTranscript(meeting.transcript ?? '')
    setKeyOutcomes(meeting.keyOutcomes ?? '')
  }, [meeting])

  const generateMutation = useMutation({
    mutationFn: () => generateMeetingTranscript(meeting.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['meetings', meeting.id] })
      queryClient.invalidateQueries({ queryKey: ['meetings'] })
    },
    onError: (error: unknown) => {
      toast.error(extractErrorMessage(error, 'Failed to start transcript generation'))
    },
  })

  function cancel() {
    setTranscript(meeting.transcript ?? '')
    setKeyOutcomes(meeting.keyOutcomes ?? '')
    setEditing(false)
  }

  async function save() {
    try {
      await saveMeetingTranscript(meeting.id, { transcript, keyOutcomes })
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['meetings', meeting.id] }),
        queryClient.invalidateQueries({ queryKey: ['meetings'] }),
      ])
      toast.success('Transcript updated')
      setEditing(false)
      onSaved()
    } catch (error: unknown) {
      toast.error(extractErrorMessage(error, 'Failed to update transcript'))
    }
  }

  const hasTranscript = !!meeting.transcript
  const status = meeting.transcriptStatus

  return (
    <div className="group flex h-full max-h-[70vh] w-full flex-col rounded-xl border border-border bg-white lg:max-h-none">
      <div className="flex shrink-0 items-center justify-between border-b border-border px-4 pb-3 pt-4">
        <p className="text-[11px] font-medium uppercase tracking-wider text-muted">Transcript</p>
        <div className="flex items-center gap-2">
          {hasTranscript && !editing && (
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard?.writeText(meeting.transcript || '')
                toast.success('Transcript copied to clipboard')
              }}
              className="text-[11px] text-muted transition-colors hover:text-ink"
            >
              Copy
            </button>
          )}
          {canManage && !editing && (
            <button
              data-manage="meetings"
              type="button"
              onClick={() => setEditing(true)}
              aria-label={hasTranscript ? 'Edit transcript' : 'Add transcript'}
              className="rounded-md border border-border px-2.5 py-1.5 text-xs text-ink transition-colors hover:bg-warm"
            >
              {hasTranscript ? 'Edit transcript' : 'Add transcript'}
            </button>
          )}
        </div>
      </div>

      {editing && canManage ? (
        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
          <div>
            <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-muted">
              Transcript
            </label>
            <textarea
              value={transcript}
              onChange={(event) => setTranscript(event.target.value)}
              className="min-h-64 w-full resize-y rounded-lg border border-border bg-surface px-3 py-2.5 text-xs leading-5 text-ink focus:border-ink/30 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-muted">
              Key outcomes
            </label>
            <textarea
              value={keyOutcomes}
              onChange={(event) => setKeyOutcomes(event.target.value)}
              className="min-h-28 w-full resize-y rounded-lg border border-border bg-surface px-3 py-2.5 text-xs leading-5 text-ink focus:border-ink/30 focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={cancel} className="text-xs text-muted hover:text-ink">
              Cancel
            </button>
            <button
              type="button"
              onClick={() => void save()}
              className="rounded-lg bg-ink px-3 py-1.5 text-xs font-medium text-white"
            >
              Save changes
            </button>
          </div>
        </div>
      ) : (
        <>
          {hasTranscript && (
            <div className="shrink-0 border-b border-border px-4 py-2.5">
              <input
                type="text"
                placeholder="Search transcript..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                className="w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-xs focus:border-ink/30 focus:outline-none"
              />
            </div>
          )}
          <div className="flex-1 overflow-y-auto px-4 py-4">
            {hasTranscript ? (
              <TranscriptBody transcript={meeting.transcript || ''} search={search} />
            ) : status === 'PROCESSING' ? (
              <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
                <div className="h-6 w-6 animate-spin rounded-full border-2 border-border border-t-ink" />
                <p className="text-xs text-muted">Generating transcript…</p>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
                <p className="text-sm font-medium text-ink">No transcript yet</p>
                {status === 'FAILED' && meeting.transcriptError && (
                  <p className="max-w-md text-xs text-tag-red-text">{meeting.transcriptError}</p>
                )}
                {meeting.recordingStorageKey && canManage ? (
                  <>
                    <p className="mb-1 text-xs text-muted">
                      Generate one automatically from the recording.
                    </p>
                    <button
                      data-manage="meetings"
                      type="button"
                      onClick={() => generateMutation.mutate()}
                      disabled={generateMutation.isPending}
                      className="rounded-lg bg-ink px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-accent disabled:opacity-50"
                    >
                      {generateMutation.isPending ? 'Generating...' : 'Generate transcript'}
                    </button>
                  </>
                ) : (
                  <p className="text-xs text-muted">
                    {canManage
                      ? 'Add a transcript manually, or upload a recording to generate one.'
                      : 'This meeting has no transcript.'}
                  </p>
                )}
              </div>
            )}
            {meeting.keyOutcomes && (
              <div className="mt-5 border-t border-border pt-4">
                <p className="mb-2 text-[11px] font-medium uppercase tracking-wider text-muted">
                  Key outcomes
                </p>
                <p className="whitespace-pre-wrap rounded-lg bg-surface px-3 py-2.5 text-xs leading-5 text-ink/80">
                  {meeting.keyOutcomes}
                </p>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}
