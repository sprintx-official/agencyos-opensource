import { useState } from 'react'
import { toast } from 'sonner'
import { extractErrorMessage } from '@/shared/lib/api'
import { inputClass, labelClass, CANDIDATE_KANBAN_COLUMNS } from '@/shared/lib/constants'
import { useUpdateCandidate, useUpdateInterviewerRemarks } from '../../../api'
import type { CandidateDTO, CandidateStatus } from '../../../types'
import { SelectMenu } from '@/shared/components/select-menu'

interface Props {
  candidate: CandidateDTO
  isManager: boolean
  variant: 'inline' | 'modal'
  onClose?: () => void
}

const STATUS_OPTIONS = CANDIDATE_KANBAN_COLUMNS.map((c) => ({ value: c.id, label: c.label }))

const trimOrNull = (v: string): string | null => (v.trim() ? v.trim() : null)

export function RemarksStatusForm({ candidate, isManager, variant, onClose }: Props) {
  const [hrRemarks, setHrRemarks] = useState(candidate.hrRemarks ?? '')
  const [interviewerRemarks, setInterviewerRemarks] = useState(candidate.interviewerRemarks ?? '')
  const [status, setStatus] = useState<CandidateStatus>(candidate.status)

  const updateCandidate = useUpdateCandidate()
  const updateInterviewerRemarks = useUpdateInterviewerRemarks()
  const saving = updateCandidate.isPending || updateInterviewerRemarks.isPending

  async function save() {
    try {
      if (isManager) {
        await updateCandidate.mutateAsync({
          id: candidate.id,
          body: {
            hrRemarks: trimOrNull(hrRemarks),
            interviewerRemarks: trimOrNull(interviewerRemarks),
            status,
          },
        })
      } else {
        await updateInterviewerRemarks.mutateAsync({
          id: candidate.id,
          interviewerRemarks: trimOrNull(interviewerRemarks),
        })
      }
      toast.success('Remarks saved')
      onClose?.()
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to save remarks'))
    }
  }

  return (
    <div className="space-y-4">
      {isManager && (
        <div>
          <label className={labelClass}>HR remarks</label>
          <textarea
            className={`${inputClass} min-h-28 resize-y`}
            value={hrRemarks}
            onChange={(e) => setHrRemarks(e.target.value)}
            placeholder="Enter HR remarks…"
          />
        </div>
      )}

      <div>
        <label className={labelClass}>Interviewer remarks</label>
        <textarea
          className={`${inputClass} min-h-28 resize-y`}
          value={interviewerRemarks}
          onChange={(e) => setInterviewerRemarks(e.target.value)}
          placeholder="Enter interviewer remarks…"
        />
      </div>

      {isManager && (
        <div>
          <label className={labelClass}>Status</label>
          <SelectMenu
            value={status}
            options={STATUS_OPTIONS}
            onChange={(v) => setStatus(v as CandidateStatus)}
            ariaLabel="Status"
            className="w-full"
          />
        </div>
      )}

      <div className="flex items-center justify-end gap-2 pt-4 border-t border-border">
        {variant === 'modal' && (
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-border px-4 h-9 text-sm font-medium text-ink hover:bg-warm cursor-pointer"
          >
            Cancel
          </button>
        )}
        <button
          type="button"
          onClick={save}
          disabled={saving}
          className="rounded-lg bg-accent text-white px-4 h-9 text-sm font-medium hover:bg-accent/90 disabled:opacity-50 cursor-pointer"
        >
          {saving ? 'Saving…' : 'Save Changes'}
        </button>
      </div>
    </div>
  )
}
