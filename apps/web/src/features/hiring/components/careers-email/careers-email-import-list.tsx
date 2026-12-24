import { useEffect, useState } from 'react'
import { ArrowLeft, Mail } from 'lucide-react'
import { toast } from 'sonner'
import { extractErrorMessage } from '@/shared/lib/api'
import { SelectMenu } from '@/shared/components/select-menu'
import {
  useBulkDismissCareersEmailCandidates,
  useBulkImportCareersEmailCandidates,
  useCareersEmailCandidates,
  useCareersEmailIntegration,
} from '../../api'
import {
  pruneCareersEmailSelection,
  retainFailedCareersEmailSelections,
  toggleAllCareersEmailSelection,
  toggleCareersEmailSelection,
} from '../../careers-email-selection'
import type { CareersEmailAttachmentDTO, CareersEmailCandidateDTO } from '../../types'
import { CareersEmailReviewModal } from './careers-email-review-modal'
import { CareersEmailBulkActions } from './careers-email-bulk-actions'

interface Props {
  onBack: () => void
  onOpenCandidate: (candidateId: string) => void
}

interface Draft {
  name: string
  attachmentId: string
}

interface ReviewTarget {
  message: CareersEmailCandidateDTO
  attachment: CareersEmailAttachmentDTO
  name: string
}

export function CareersEmailImportList({ onBack, onOpenCandidate }: Props) {
  const integration = useCareersEmailIntegration()
  const configured = integration.data?.configured === true
  const messages = useCareersEmailCandidates(configured)
  const bulkImport = useBulkImportCareersEmailCandidates()
  const bulkDismiss = useBulkDismissCareersEmailCandidates()
  const [drafts, setDrafts] = useState<Record<string, Draft>>({})
  const [review, setReview] = useState<ReviewTarget | null>(null)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [rowErrors, setRowErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    const visibleIds = (messages.data ?? []).map((message) => message.messageId)
    setSelected((current) => pruneCareersEmailSelection(current, visibleIds))
    const visible = new Set(visibleIds)
    setRowErrors((current) =>
      Object.fromEntries(Object.entries(current).filter(([messageId]) => visible.has(messageId))),
    )
  }, [messages.data])

  function draftFor(message: CareersEmailCandidateDTO): Draft {
    return (
      drafts[message.messageId] ?? {
        name: message.proposedName,
        attachmentId: message.defaultAttachmentId,
      }
    )
  }

  function updateDraft(message: CareersEmailCandidateDTO, changes: Partial<Draft>) {
    setDrafts((current) => {
      const existing = current[message.messageId] ?? {
        name: message.proposedName,
        attachmentId: message.defaultAttachmentId,
      }
      return {
        ...current,
        [message.messageId]: { ...existing, ...changes },
      }
    })
  }

  function openReview(message: CareersEmailCandidateDTO) {
    const draft = draftFor(message)
    const attachment = message.attachments.find((value) => value.id === draft.attachmentId)
    if (!attachment || !draft.name.trim()) return
    setReview({ message, attachment, name: draft.name.trim() })
  }

  function handleCreated(candidateId: string) {
    setReview(null)
    toast.success('Candidate created', {
      action: { label: 'Open candidate', onClick: () => onOpenCandidate(candidateId) },
    })
  }

  async function createSelected() {
    const items = (messages.data ?? [])
      .filter((message) => selected.has(message.messageId))
      .map((message) => ({ message, draft: draftFor(message) }))
    if (items.some(({ draft }) => !draft.name.trim())) {
      toast.error('Enter a candidate name for every selected application')
      return
    }
    try {
      const result = await bulkImport.mutateAsync(
        items.map(({ message, draft }) => ({
          messageId: message.messageId,
          attachmentId: draft.attachmentId,
          name: draft.name.trim(),
        })),
      )
      const failures = result.results.filter((value) => value.status === 'FAILED')
      setRowErrors(Object.fromEntries(failures.map((value) => [value.messageId, value.message])))
      setSelected((current) => retainFailedCareersEmailSelections(current, result.results))
      const created = result.results.length - failures.length
      toast.success(
        `${created} candidate${created === 1 ? '' : 's'} created, ${failures.length} failed`,
      )
    } catch (error) {
      toast.error(extractErrorMessage(error, 'Could not create selected candidates'))
    }
  }

  async function dismissSelected() {
    const messageIds = (messages.data ?? [])
      .map((message) => message.messageId)
      .filter((messageId) => selected.has(messageId))
    try {
      await bulkDismiss.mutateAsync(messageIds)
      setSelected((current) => {
        const next = new Set(current)
        messageIds.forEach((messageId) => next.delete(messageId))
        return next
      })
      setRowErrors((current) =>
        Object.fromEntries(
          Object.entries(current).filter(([messageId]) => !messageIds.includes(messageId)),
        ),
      )
      toast.success(
        `${messageIds.length} application${messageIds.length === 1 ? '' : 's'} dismissed`,
      )
    } catch (error) {
      toast.error(extractErrorMessage(error, 'Could not dismiss selected applications'))
    }
  }

  return (
    <div className="flex min-h-0 flex-col gap-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="rounded-lg border border-border p-2 text-muted hover:bg-warm hover:text-ink"
            aria-label="Back to candidates"
          >
            <ArrowLeft size={16} />
          </button>
          <div>
            <h2 className="text-lg font-semibold text-ink">Import from Careers Email</h2>
            <p className="text-xs text-muted">
              Unimported applications received during the last 30 days
            </p>
          </div>
        </div>
        {integration.data?.mailbox && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-warm px-3 py-1 text-xs text-muted">
            <Mail size={13} /> {integration.data.mailbox}
          </span>
        )}
      </header>

      {integration.isLoading && <StateCard>Checking careers email integration…</StateCard>}
      {integration.isError && (
        <ErrorCard message="Could not check careers email" onRetry={() => integration.refetch()} />
      )}
      {!integration.isLoading && integration.data && !configured && (
        <StateCard>
          <span className="font-medium text-ink">Careers email is not configured</span>
          <span className="mt-1 text-xs">
            Add the Microsoft tenant, application, secret, and mailbox environment values.
          </span>
        </StateCard>
      )}
      {configured && messages.isLoading && <StateCard>Fetching candidate emails…</StateCard>}
      {configured && messages.isError && (
        <ErrorCard message="Could not fetch careers email" onRetry={() => messages.refetch()} />
      )}
      {configured && !messages.isLoading && !messages.isError && messages.data?.length === 0 && (
        <StateCard>
          <span className="font-medium text-ink">No new candidate emails</span>
          <span className="mt-1 text-xs">
            Every eligible email from the last 30 days is imported.
          </span>
        </StateCard>
      )}

      {selected.size > 0 && (
        <CareersEmailBulkActions
          selectedCount={selected.size}
          pendingAction={bulkImport.isPending ? 'create' : bulkDismiss.isPending ? 'dismiss' : null}
          onCreate={createSelected}
          onDismiss={dismissSelected}
          onClear={() => setSelected(new Set())}
        />
      )}

      {configured && messages.data && messages.data.length > 0 && (
        <div className="overflow-hidden rounded-xl border border-border bg-white">
          <div className="hidden grid-cols-[auto_minmax(12rem,1.2fr)_minmax(12rem,1.3fr)_minmax(11rem,1fr)_auto] gap-4 border-b border-border bg-surface px-4 py-2 text-[11px] font-medium uppercase tracking-wider text-muted md:grid">
            <input
              type="checkbox"
              aria-label="Select all applications"
              checked={messages.data.every((message) => selected.has(message.messageId))}
              onChange={() =>
                setSelected((current) =>
                  toggleAllCareersEmailSelection(
                    current,
                    messages.data.map((message) => message.messageId),
                  ),
                )
              }
              className="h-4 w-4 accent-accent"
            />
            <span>Candidate</span>
            <span>Email</span>
            <span>Resume</span>
            <span>Action</span>
          </div>
          <div>
            {messages.data.map((message) => {
              const draft = draftFor(message)
              return (
                <div
                  key={message.messageId}
                  className="grid gap-3 border-b border-border p-4 last:border-b-0 md:grid-cols-[auto_minmax(12rem,1.2fr)_minmax(12rem,1.3fr)_minmax(11rem,1fr)_auto] md:items-center md:gap-4"
                >
                  <input
                    type="checkbox"
                    aria-label={`Select ${message.proposedName}`}
                    checked={selected.has(message.messageId)}
                    onChange={() =>
                      setSelected((current) =>
                        toggleCareersEmailSelection(current, message.messageId),
                      )
                    }
                    className="h-4 w-4 accent-accent"
                  />
                  <div className="min-w-0">
                    <label className="mb-1 block text-[11px] font-medium uppercase text-muted md:hidden">
                      Candidate
                    </label>
                    <input
                      aria-label="Candidate name"
                      value={draft.name}
                      onChange={(event) => updateDraft(message, { name: event.target.value })}
                      className="h-9 w-full rounded-md border border-border px-3 text-sm text-ink focus:outline-none focus:ring-1 focus:ring-accent"
                    />
                    {rowErrors[message.messageId] && (
                      <p className="mt-1 text-xs text-red-600">{rowErrors[message.messageId]}</p>
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-ink">{message.senderEmail}</p>
                    <p className="truncate text-xs text-muted">{message.subject}</p>
                    <p className="mt-0.5 text-[11px] text-muted">
                      {new Date(message.receivedAt).toLocaleString()}
                    </p>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium uppercase text-muted md:hidden">
                      Resume
                    </label>
                    <SelectMenu
                      ariaLabel="Resume attachment"
                      value={draft.attachmentId}
                      options={message.attachments.map((attachment) => ({
                        value: attachment.id,
                        label: attachment.fileName,
                      }))}
                      onChange={(attachmentId) => updateDraft(message, { attachmentId })}
                      className="w-full"
                    />
                  </div>
                  <button
                    data-manage="hiring"
                    type="button"
                    onClick={() => openReview(message)}
                    disabled={!draft.name.trim()}
                    className="h-9 whitespace-nowrap rounded-lg bg-accent px-4 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Review & Create
                  </button>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {review && (
        <CareersEmailReviewModal
          message={review.message}
          attachment={review.attachment}
          candidateName={review.name}
          onClose={() => setReview(null)}
          onCreated={handleCreated}
        />
      )}
    </div>
  )
}

function StateCard({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-52 flex-col items-center justify-center rounded-xl border border-border bg-white px-6 text-center text-sm text-muted">
      {children}
    </div>
  )
}

function ErrorCard({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <StateCard>
      <span className="font-medium text-ink">{message}</span>
      <button
        type="button"
        onClick={onRetry}
        className="mt-3 rounded-lg border border-border bg-white px-3 py-1.5 text-sm font-medium text-ink hover:bg-warm"
      >
        Retry
      </button>
    </StateCard>
  )
}
