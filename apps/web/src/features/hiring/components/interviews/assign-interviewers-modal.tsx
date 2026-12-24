import { Modal } from '@/shared/components/modal'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { extractErrorMessage } from '@/shared/lib/api'
import { UserAvatar } from '@/shared/components/user-avatar'
import { useActiveUsers, useAssignInterviewers, useCandidateAssignments } from '../../api'
import type { QuestionInterviewType } from '../../types'

interface Props {
  candidateId: string
  candidateName: string
  onClose: () => void
}

const STAGES: { value: QuestionInterviewType; label: string }[] = [
  { value: 'CALL_INTERVIEW', label: 'Call Interview' },
  { value: 'TECHNICAL_INTERVIEW', label: 'Technical Interview' },
  { value: 'FINAL_INTERVIEW', label: 'Final Interview' },
]

export function AssignInterviewersModal({ candidateId, candidateName, onClose }: Props) {
  const { data: assignments } = useCandidateAssignments(candidateId)
  const assign = useAssignInterviewers()
  const { data: users } = useActiveUsers()

  const [activeStage, setActiveStage] = useState<QuestionInterviewType>('CALL_INTERVIEW')
  const [selection, setSelection] = useState<Record<QuestionInterviewType, Set<string>>>({
    CALL_INTERVIEW: new Set(),
    TECHNICAL_INTERVIEW: new Set(),
    FINAL_INTERVIEW: new Set(),
  })

  useEffect(() => {
    if (!assignments) return
    setSelection({
      CALL_INTERVIEW: new Set(assignments.callInterview.map((u) => u.id)),
      TECHNICAL_INTERVIEW: new Set(assignments.technicalInterview.map((u) => u.id)),
      FINAL_INTERVIEW: new Set(assignments.finalInterview.map((u) => u.id)),
    })
  }, [assignments])

  const current = selection[activeStage]

  function toggle(userId: string) {
    setSelection((prev) => {
      const next = new Set(prev[activeStage])
      if (next.has(userId)) next.delete(userId)
      else next.add(userId)
      return { ...prev, [activeStage]: next }
    })
  }

  async function save() {
    try {
      await assign.mutateAsync({
        candidateId,
        body: {
          callInterview: [...selection.CALL_INTERVIEW],
          technicalInterview: [...selection.TECHNICAL_INTERVIEW],
          finalInterview: [...selection.FINAL_INTERVIEW],
        },
      })
      toast.success('Interviewers assigned')
      onClose()
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to assign interviewers'))
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      unstyled
      ariaLabel="Assign interviewers"
      className="fixed inset-0 z-60 flex items-center justify-center bg-black/40 p-4"
    >
      <div
        className="w-full max-w-2xl bg-white rounded-2xl shadow-2xl flex flex-col max-h-[88vh] overflow-hidden"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <header className="shrink-0 border-b border-border px-6 py-4">
          <h2 className="text-lg font-semibold text-ink">Assign Interviewers</h2>
          <p className="text-sm text-muted mt-0.5">
            Assign interviewers to different stages for{' '}
            <span className="font-medium text-ink">{candidateName}</span>
          </p>
        </header>

        <div className="shrink-0 grid grid-cols-3 gap-1 rounded-lg bg-surface p-1 mx-6 mt-4">
          {STAGES.map((s) => (
            <button
              key={s.value}
              onClick={() => setActiveStage(s.value)}
              className={`rounded-md px-2 py-2 text-sm font-medium transition-colors cursor-pointer ${
                activeStage === s.value
                  ? 'bg-white text-ink shadow-sm'
                  : 'text-muted hover:text-ink'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        <p className="px-6 pt-3 text-xs font-medium">
          {current.size > 0 ? (
            <span className="text-accent">
              {current.size} interviewer{current.size !== 1 ? 's' : ''} selected
            </span>
          ) : (
            <span className="text-muted">No interviewers selected for this stage</span>
          )}
        </p>

        <div className="flex-1 min-h-0 overflow-y-auto px-6 py-3 space-y-2">
          {(users ?? []).map((u) => {
            const checked = current.has(u.id)
            const name = `${u.firstName} ${u.lastName}`
            return (
              <label
                key={u.id}
                className={`flex items-center gap-3 rounded-lg border px-3 py-3 cursor-pointer transition-colors ${
                  checked ? 'border-accent bg-accent/5' : 'border-border hover:bg-warm'
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggle(u.id)}
                  className="accent-accent"
                />
                <UserAvatar name={name} src={u.avatarUrl} userId={u.id} size="sm" />
                <span className="flex-1 min-w-0">
                  <span className="block text-sm font-medium text-ink truncate">{name}</span>
                  <span className="block text-xs text-muted truncate">{u.email}</span>
                </span>
                <span className="inline-flex items-center rounded-full bg-warm text-muted px-2 py-0.5 text-[11px] font-medium capitalize shrink-0">
                  {u.role?.toLowerCase()}
                </span>
              </label>
            )
          })}
        </div>

        <footer className="shrink-0 flex items-center gap-2 border-t border-border px-6 py-4">
          <button
            onClick={onClose}
            className="flex-1 rounded-lg border border-border px-4 h-9 text-sm font-medium text-ink hover:bg-warm cursor-pointer"
          >
            Cancel
          </button>
          <button
            onClick={save}
            disabled={assign.isPending}
            className="flex-1 rounded-lg bg-accent text-white px-4 h-9 text-sm font-medium hover:bg-accent/90 disabled:opacity-50 cursor-pointer"
          >
            {assign.isPending ? 'Saving…' : 'Save Changes'}
          </button>
        </footer>
      </div>
    </Modal>
  )
}
