import { Modal } from '@/shared/components/modal'
import { useEffect, useState } from 'react'
import { Building2, Home, X } from 'lucide-react'
import type { AttendanceLocation } from '../types'

interface Props {
  open: boolean
  prompt: string
  description?: string
  pending?: boolean
  onConfirm: (location: AttendanceLocation) => void
  onClose: () => void
}

const DEFAULT_DESCRIPTION =
  'Select your current location to update your status and coordinate with the team.'

export function LocationModal({
  open,
  prompt,
  description = DEFAULT_DESCRIPTION,
  pending,
  onConfirm,
  onClose,
}: Props) {
  const [selected, setSelected] = useState<AttendanceLocation | null>(null)

  useEffect(() => {
    if (!open) setSelected(null)
  }, [open])

  if (!open) return null

  return (
    <Modal
      open
      onClose={onClose}
      unstyled
      ariaLabelledBy="location-modal-heading"
      className="theme-light fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4"
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-border bg-white p-6 shadow-xl sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative">
          <button
            type="button"
            onClick={onClose}
            className="absolute right-0 top-0 inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-muted transition hover:bg-warm"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
          <h2
            id="location-modal-heading"
            className="text-2xl font-medium text-ink"
            style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
          >
            {prompt}
          </h2>
          <p className="mt-2 text-sm text-muted">{description}</p>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <LocationCard
            label="Office"
            caption="Corporate HQ"
            icon={<Building2 className="h-5 w-5" />}
            selected={selected === 'OFFICE'}
            tone="blue"
            disabled={pending}
            onClick={() => setSelected('OFFICE')}
          />
          <LocationCard
            label="Remote"
            caption="Home or elsewhere"
            icon={<Home className="h-5 w-5" />}
            selected={selected === 'REMOTE'}
            tone="purple"
            disabled={pending}
            onClick={() => setSelected('REMOTE')}
          />
        </div>

        <button
          type="button"
          disabled={selected === null || pending}
          onClick={() => selected && onConfirm(selected)}
          className="mt-6 inline-flex h-11 w-full cursor-pointer items-center justify-center rounded-full bg-ink px-5 text-sm font-medium uppercase tracking-wide text-surface transition hover:bg-accent disabled:cursor-not-allowed disabled:opacity-40"
        >
          Confirm Selection
        </button>
      </div>
    </Modal>
  )
}

interface CardProps {
  label: string
  caption: string
  icon: React.ReactNode
  selected: boolean
  tone: 'blue' | 'purple'
  disabled?: boolean
  onClick: () => void
}

function LocationCard({ label, caption, icon, selected, tone, disabled, onClick }: CardProps) {
  const ringClass =
    tone === 'blue' ? 'ring-tag-blue-text bg-tag-blue/40' : 'ring-tag-purple-text bg-tag-purple/40'
  const iconBubbleClass =
    tone === 'blue' ? 'bg-tag-blue text-tag-blue-text' : 'bg-tag-purple text-tag-purple-text'
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`flex cursor-pointer flex-col items-center gap-3 rounded-xl border border-border bg-warm px-5 py-6 text-center transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-40 ${
        selected ? `ring-2 ring-offset-2 ${ringClass}` : ''
      }`}
    >
      <span
        className={`inline-flex h-12 w-12 items-center justify-center rounded-full ${iconBubbleClass}`}
      >
        {icon}
      </span>
      <span className="text-sm font-semibold text-ink">{label}</span>
      <span className="text-xs uppercase tracking-wide text-muted">{caption}</span>
    </button>
  )
}
