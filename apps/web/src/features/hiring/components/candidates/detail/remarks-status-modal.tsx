import { Modal } from '@/shared/components/modal'
import type { CandidateDTO } from '../../../types'
import { RemarksStatusForm } from './remarks-status-form'

interface Props {
  candidate: CandidateDTO
  isManager: boolean
  onClose: () => void
}

function ChatIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="text-accent"
    >
      <path d="M21 11.5a8.38 8.38 0 0 1-8.5 8.5 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8A8.5 8.5 0 0 1 12.5 3 8.38 8.38 0 0 1 21 11.5z" />
    </svg>
  )
}

export function RemarksStatusModal({ candidate, isManager, onClose }: Props) {
  return (
    <Modal
      open
      onClose={onClose}
      unstyled
      ariaLabel="Candidate remarks"
      className="fixed inset-0 z-60 flex items-center justify-center bg-black/40 p-4"
    >
      <div
        className="w-full max-w-lg bg-white rounded-2xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <header className="shrink-0 border-b border-border px-6 py-4">
          <h2 className="text-lg font-semibold text-ink flex items-center gap-2">
            <ChatIcon />
            Remarks &amp; Status
          </h2>
          <p className="text-sm text-muted mt-0.5">
            Add or update remarks and status for{' '}
            <span className="font-medium text-ink">{candidate.name}</span>
          </p>
        </header>

        <div className="flex-1 min-h-0 overflow-y-auto px-6 py-4">
          <RemarksStatusForm
            candidate={candidate}
            isManager={isManager}
            variant="modal"
            onClose={onClose}
          />
        </div>
      </div>
    </Modal>
  )
}
