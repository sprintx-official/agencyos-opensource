import { SelectMenu } from '@/shared/components/select-menu'
import { Modal } from '@/shared/components/modal'
import { useState } from 'react'
import { toast } from 'sonner'
import { useApproveLeave } from '../api'
import type { AttendanceLeaveReason } from '../types'
import { LEAVE_TYPE_LABELS } from '@agencyos/types'
import { LEAVE_TYPES } from '@agencyos/types'
import { usePolicy } from '@/shared/hooks/use-policy'

interface Props {
  requestId: string | null
  onClose: () => void
}

export function ApproveTypeModal({ requestId, onClose }: Props) {
  const { enabledLeaveTypes } = usePolicy()
  const [type, setType] = useState<AttendanceLeaveReason>(enabledLeaveTypes[0])
  const options = LEAVE_TYPES.filter((t) => enabledLeaveTypes.includes(t)).map((t) => ({
    value: t,
    label: LEAVE_TYPE_LABELS[t],
  }))
  const approve = useApproveLeave()
  if (!requestId) return null

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    try {
      await approve.mutateAsync({ id: requestId!, type })
      toast.success('Request approved')
      onClose()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Approve failed')
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      unstyled
      ariaLabel="Approve leave type"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4"
    >
      <form
        onSubmit={submit}
        className="w-full max-w-md rounded-xl border border-border bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <h3
            className="text-lg text-ink"
            style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
          >
            Approve — pick leave bucket
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-muted hover:text-ink text-lg leading-none px-2 py-1 rounded hover:bg-warm cursor-pointer"
          >
            ×
          </button>
        </div>
        <div className="px-5 py-4 space-y-3">
          <p className="text-xs text-muted">
            This request doesn&apos;t have a leave type yet. Pick which bucket it should be deducted
            from.
          </p>
          <SelectMenu
            ariaLabel="Leave type"
            value={type}
            options={options}
            onChange={setType}
            className="w-full"
          />
        </div>
        <div className="px-5 py-3 border-t border-border flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="text-sm text-muted hover:text-ink px-3 py-1.5 rounded hover:bg-warm cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={approve.isPending}
            className="text-sm bg-ink text-white px-4 py-1.5 rounded hover:opacity-90 disabled:opacity-50 cursor-pointer"
          >
            {approve.isPending ? 'Approving…' : 'Approve'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
