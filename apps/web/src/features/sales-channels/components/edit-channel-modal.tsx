import { SelectMenu } from '@/shared/components/select-menu'
import { useState } from 'react'
import { useUpdateSalesChannel } from '../hooks/use-sales-channels'
import { inputClass, labelClass } from '@/shared/lib/constants'
import { Modal } from '@/shared/components/modal'
import { channelStatusBadge, CHANNEL_STATUSES } from '../types'
import type { SalesChannelStatus } from '../types'
import type { SalesChannel } from '@agencyos/types'

interface EditChannelModalProps {
  channel: SalesChannel
  onClose: () => void
}

const statusOptions = CHANNEL_STATUSES.map((s) => ({
  value: s,
  label: channelStatusBadge[s].label,
}))

export function EditChannelModal({ channel, onClose }: EditChannelModalProps) {
  const [form, setForm] = useState({
    name: channel.name,
    url: channel.url ?? '',
    status: channel.status as SalesChannelStatus,
  })
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({})

  const updateMutation = useUpdateSalesChannel(channel.id, onClose)

  function validate(): boolean {
    const e: Partial<Record<string, string>> = {}
    if (!form.name.trim()) e.name = 'Name is required'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!validate()) return
    const payload: Record<string, string> = { name: form.name, status: form.status }
    if (form.url.trim()) payload.url = form.url.trim()
    updateMutation.mutate(payload)
  }

  return (
    <Modal open={true} onClose={onClose}>
      <div className="relative bg-white rounded-2xl shadow-xl w-full max-w-md mx-4 sm:mx-0 p-6 modal-panel">
        <div className="flex items-center justify-between mb-5">
          <h2
            className="text-xl text-ink"
            style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
          >
            Edit Channel
          </h2>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-muted hover:text-ink hover:bg-warm transition-colors"
          >
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              viewBox="0 0 24 24"
            >
              <path d="M18 6L6 18M6 6l12 12" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className={labelClass}>Name *</label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              className={inputClass}
            />
            {errors.name && <p className="text-xs text-red-500 mt-1">{errors.name}</p>}
          </div>

          <div>
            <label className={labelClass}>URL</label>
            <input
              type="url"
              placeholder="https://…"
              value={form.url}
              onChange={(e) => setForm((p) => ({ ...p, url: e.target.value }))}
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>Status</label>
            <SelectMenu
              value={form.status}
              options={statusOptions}
              onChange={(status) => setForm((p) => ({ ...p, status }))}
              ariaLabel="Status"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm text-muted hover:text-ink border border-border rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={updateMutation.isPending}
              className="px-4 py-2 bg-ink text-white text-sm rounded-lg hover:bg-ink/90 disabled:opacity-50 transition-colors"
            >
              {updateMutation.isPending ? 'Saving…' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </Modal>
  )
}
