import { Modal } from '@/shared/components/modal'
import { useEffect, useMemo, useState } from 'react'
import { Loader2, RefreshCw, X } from 'lucide-react'
import type {
  BenchReason,
  BulkBenchAction,
  BulkBenchConfirmResult,
  BulkBenchPeriod,
  BulkBenchPreview,
  BulkBenchScope,
  TeamInfo,
} from '@agencyos/types'
import type { BulkBenchConfirmInput, BulkBenchPreviewInput } from '@agencyos/validation'
import { useAuthStore } from '@/shared/lib/auth'
import { extractErrorMessage } from '@/shared/lib/api'
import { useBulkBenchPreview, useConfirmBulkBench } from '../api'
import {
  buildBulkBenchConfirmRows,
  bulkBenchActionsForRole,
  reconcileBulkBenchSelection,
  summarizeBulkBenchSelection,
  type BulkBenchSelection,
} from '../bulk-bench-state'
import { BulkBenchConfirmation } from './bulk-bench-confirmation'
import { BulkBenchManageFooter } from './bulk-bench-manage-footer'
import { BulkBenchOverviewTable } from './bulk-bench-overview-table'
import { BulkBenchResult } from './bulk-bench-result'
import { BulkBenchToolbar } from './bulk-bench-toolbar'

type DialogStep = 'MANAGE' | 'CONFIRM' | 'RESULT'

interface BulkBenchDialogProps {
  teams: TeamInfo[]
  onClose: () => void
  isTeamLeadEntry?: boolean
  initialTeamId?: string
  initialMemberId?: string | null
  initialAction?: BulkBenchAction
  initialPeriod?: BulkBenchPeriod
  initialDate?: Date
}

const ACTION_TITLES: Record<BulkBenchAction, string> = {
  DECLARE_SELF: 'Declare my bench',
  ADD: 'Add bench time',
  APPROVE: 'Approve bench requests',
}

function localDateString(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function emptySelection(): BulkBenchSelection {
  return { selectedKeys: [], hoursByKey: {}, activeKey: null }
}

export function BulkBenchDialog({
  teams,
  onClose,
  isTeamLeadEntry = false,
  initialTeamId,
  initialMemberId,
  initialAction,
  initialPeriod = 'WEEK',
  initialDate = new Date(),
}: BulkBenchDialogProps) {
  const actor = useAuthStore((state) => state.user)
  const actions = useMemo(
    () => (actor ? bulkBenchActionsForRole(actor.role, isTeamLeadEntry) : []),
    [actor, isTeamLeadEntry],
  )
  const preferredAction =
    initialMemberId && initialMemberId === actor?.id && actions.includes('DECLARE_SELF')
      ? 'DECLARE_SELF'
      : initialAction && actions.includes(initialAction)
        ? initialAction
        : (actions[0] ?? 'ADD')
  const preferredMember =
    preferredAction === 'ADD' && initialMemberId === actor?.id ? '' : (initialMemberId ?? '')

  const [step, setStep] = useState<DialogStep>('MANAGE')
  const [action, setAction] = useState<BulkBenchAction>(preferredAction)
  const [period, setPeriod] = useState<BulkBenchPeriod>(initialPeriod)
  const [anchorDate, setAnchorDate] = useState(localDateString(initialDate))
  const [teamId, setTeamId] = useState(initialTeamId ?? teams[0]?.id ?? '')
  const [scope, setScope] = useState<BulkBenchScope>(
    preferredAction === 'DECLARE_SELF' ? 'SELF' : preferredMember ? 'MEMBER' : 'TEAM',
  )
  const [userId, setUserId] = useState(preferredMember)
  const [reason, setReason] = useState<BenchReason>('NO_ASSIGNED_WORK')
  const [note, setNote] = useState('')
  const [selection, setSelection] = useState<BulkBenchSelection>(emptySelection)
  const [result, setResult] = useState<BulkBenchConfirmResult | null>(null)
  const [resultPreview, setResultPreview] = useState<BulkBenchPreview | null>(null)
  const today = localDateString(new Date())

  const previewInput = useMemo<BulkBenchPreviewInput | null>(() => {
    if (!actor || !anchorDate) return null
    if (action === 'DECLARE_SELF') {
      return { action, period, anchorDate, scope: 'SELF', reason }
    }
    if (!teamId || (scope === 'MEMBER' && !userId)) return null
    const targetScope = scope === 'SELF' ? 'TEAM' : scope
    return {
      action,
      period,
      anchorDate,
      teamId,
      scope: targetScope,
      ...(targetScope === 'MEMBER' ? { userId } : {}),
      ...(action === 'ADD' ? { reason } : {}),
    }
  }, [action, actor, anchorDate, period, reason, scope, teamId, userId])

  const previewQuery = useBulkBenchPreview(previewInput)
  const preview = previewQuery.data ?? null
  const confirmMutation = useConfirmBulkBench()

  useEffect(() => {
    setSelection((current) =>
      preview ? reconcileBulkBenchSelection(current, preview) : emptySelection(),
    )
  }, [preview])

  if (!actor) return null

  function resetSelection() {
    setSelection(emptySelection())
    setStep('MANAGE')
  }

  function changeAction(next: BulkBenchAction) {
    setAction(next)
    resetSelection()
    if (next === 'DECLARE_SELF') {
      setScope('SELF')
      setUserId('')
    } else {
      setScope('TEAM')
      setUserId('')
    }
  }

  function changeTeam(next: string) {
    setTeamId(next)
    setScope('TEAM')
    setUserId('')
    resetSelection()
  }

  const summary = preview
    ? summarizeBulkBenchSelection(selection, preview.rows)
    : { people: 0, rows: 0, hours: 0 }
  const confirmRows = preview ? buildBulkBenchConfirmRows(action, selection, preview.rows) : []
  const activeRow =
    action === 'APPROVE' || !preview || !selection.activeKey
      ? null
      : preview.rows.find(
          (row) => row.key === selection.activeKey && selection.selectedKeys.includes(row.key),
        )

  function confirmEntries() {
    if (!previewInput || !preview || confirmRows.length === 0) return
    const input: BulkBenchConfirmInput = { ...previewInput, note, rows: confirmRows }
    const snapshot = preview
    confirmMutation.mutate(input, {
      onSuccess: (data) => {
        setResult(data)
        setResultPreview(snapshot)
        setStep('RESULT')
      },
    })
  }

  const stepLabel =
    step === 'MANAGE'
      ? preview
        ? `${preview.periodStart} to ${preview.periodEnd}`
        : 'Choose a target and reporting period'
      : step === 'CONFIRM'
        ? 'Final confirmation'
        : 'Completed'

  return (
    <Modal
      open
      onClose={onClose}
      unstyled
      ariaLabelledBy="bulk-bench-heading"
      closeOnEscape={!confirmMutation.isPending}
      closeOnBackdropClick={!confirmMutation.isPending}
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/35 p-0 sm:p-4"
    >
      <div
        className="flex h-full max-h-[96vh] w-full max-w-7xl flex-col overflow-hidden border border-border bg-white shadow-xl sm:h-auto sm:min-h-[70vh] sm:rounded-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="flex shrink-0 items-start justify-between border-b border-border px-5 py-3.5">
          <div>
            <h2
              id="bulk-bench-heading"
              className="text-2xl text-ink"
              style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
            >
              {ACTION_TITLES[action]}
            </h2>
            <p className="mt-0.5 text-xs text-muted">{stepLabel}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={confirmMutation.isPending}
            aria-label="Close"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted hover:bg-warm disabled:opacity-40"
          >
            <X size={17} />
          </button>
        </header>

        {step === 'MANAGE' && (
          <BulkBenchToolbar
            actions={actions}
            action={action}
            onActionChange={changeAction}
            period={period}
            onPeriodChange={(next) => {
              setPeriod(next)
              resetSelection()
            }}
            anchorDate={anchorDate}
            onAnchorDateChange={(next) => {
              setAnchorDate(next)
              resetSelection()
            }}
            today={today}
            teams={teams}
            teamId={teamId}
            onTeamChange={changeTeam}
            scope={scope}
            onScopeChange={(next) => {
              setScope(next)
              setUserId('')
              resetSelection()
            }}
            userId={userId}
            onUserChange={(next) => {
              setUserId(next)
              resetSelection()
            }}
            actorId={actor.id}
            actorRole={actor.role}
            reason={reason}
            onReasonChange={setReason}
            note={note}
            onNoteChange={setNote}
            isLoading={previewQuery.isFetching}
          />
        )}

        <main
          className={`min-h-0 flex-1 ${
            step === 'MANAGE' ? 'overflow-auto bg-white' : 'overflow-y-auto p-5'
          }`}
        >
          {step === 'MANAGE' && previewInput && previewQuery.isPending && (
            <div className="grid min-h-72 place-items-center text-sm text-muted">
              <span className="inline-flex items-center gap-2">
                <Loader2 size={16} className="animate-spin" />
                Loading bench overview…
              </span>
            </div>
          )}
          {step === 'MANAGE' && previewQuery.isError && (
            <div className="grid min-h-72 place-items-center px-6 text-center">
              <div>
                <p className="text-sm font-medium text-tag-red-text">
                  {extractErrorMessage(previewQuery.error, 'Failed to load bench overview')}
                </p>
                <button
                  type="button"
                  onClick={() => previewQuery.refetch()}
                  className="mt-3 inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-xs font-medium text-ink hover:bg-warm"
                >
                  <RefreshCw size={14} />
                  Try again
                </button>
              </div>
            </div>
          )}
          {step === 'MANAGE' && preview && !previewQuery.isError && (
            <BulkBenchOverviewTable
              action={action}
              preview={preview}
              selection={selection}
              onSelectionChange={setSelection}
            />
          )}
          {step === 'MANAGE' && !previewInput && (
            <div className="grid min-h-72 place-items-center px-6 text-center">
              <div>
                <p className="text-sm font-medium text-ink">Select a team or member</p>
                <p className="mt-1 text-xs text-muted">
                  The date-by-date bench overview will load automatically.
                </p>
              </div>
            </div>
          )}

          {step === 'CONFIRM' && (
            <BulkBenchConfirmation action={action} scope={scope} summary={summary} />
          )}

          {step === 'RESULT' && result && resultPreview && (
            <BulkBenchResult result={result} preview={resultPreview} />
          )}
        </main>

        <footer className="flex shrink-0 flex-wrap items-center gap-3 border-t border-border px-5 py-3">
          {step === 'MANAGE' && (
            <BulkBenchManageFooter
              action={action}
              preview={preview}
              selection={selection}
              activeRow={activeRow ?? null}
              summary={summary}
              isFetching={previewQuery.isFetching}
              onSelectionChange={setSelection}
              onCancel={onClose}
              onReview={() => setStep('CONFIRM')}
            />
          )}
          {step === 'CONFIRM' && (
            <>
              <button
                type="button"
                disabled={confirmMutation.isPending}
                onClick={() => setStep('MANAGE')}
                className="text-sm text-muted disabled:opacity-40"
              >
                Back
              </button>
              <button
                type="button"
                disabled={confirmMutation.isPending}
                onClick={confirmEntries}
                className="ml-auto inline-flex items-center gap-2 rounded-lg bg-ink px-4 py-2 text-sm font-medium text-white disabled:opacity-40"
              >
                {confirmMutation.isPending && <Loader2 size={15} className="animate-spin" />}
                Confirm {summary.rows} {summary.rows === 1 ? 'entry' : 'entries'}
              </button>
            </>
          )}
          {step === 'RESULT' && (
            <button
              type="button"
              onClick={onClose}
              className="ml-auto rounded-lg bg-ink px-4 py-2 text-sm font-medium text-white"
            >
              Close
            </button>
          )}
        </footer>
      </div>
    </Modal>
  )
}
