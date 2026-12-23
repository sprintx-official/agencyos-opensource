import { SelectMenu } from '@/shared/components/select-menu'
import { useState } from 'react'
import { useCreateSalesChannel } from '../hooks/use-sales-channels'
import { inputClass, labelClass, platformStyle } from '@/shared/lib/constants'
import { Modal } from '@/shared/components/modal'
import { channelTypeBadge, CHANNEL_TYPES, PLATFORMS } from '../types'
import type { SalesChannelType, UserInfo } from '../types'

type ChannelFormData = {
  name: string
  type: SalesChannelType | ''
  platform: string
  url: string
  ownerId: string
}

type ChannelPayload = {
  name: string
  type: SalesChannelType
  platform: string
  url?: string
  ownerId?: string
}

interface CreateChannelModalProps {
  onClose: () => void
  users: UserInfo[]
}

const typeOptions = CHANNEL_TYPES.map((t) => ({ value: t, label: channelTypeBadge[t].label }))
const platformOptions = PLATFORMS.map((p) => ({ value: p, label: platformStyle[p]?.label ?? p }))

export function CreateChannelModal({ onClose, users }: CreateChannelModalProps) {
  const [form, setForm] = useState<ChannelFormData>({
    name: '',
    type: '',
    platform: '',
    url: '',
    ownerId: '',
  })
  const ownerOptions = [
    { value: '', label: 'No owner' },
    ...users.map((u) => ({ value: u.id, label: `${u.firstName} ${u.lastName}` })),
  ]
  const [errors, setErrors] = useState<Partial<Record<keyof ChannelFormData, string>>>({})

  const createMutation = useCreateSalesChannel(onClose)

  function validate(): boolean {
    const e: Partial<Record<keyof ChannelFormData, string>> = {}
    if (!form.name.trim()) e.name = 'Name is required'
    if (!form.type) e.type = 'Type is required'
    if (!form.platform) e.platform = 'Platform is required'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!validate()) return
    const payload: ChannelPayload = {
      name: form.name.trim(),
      type: form.type as SalesChannelType,
      platform: form.platform,
    }
    if (form.url.trim()) payload.url = form.url.trim()
    if (form.ownerId) payload.ownerId = form.ownerId
    createMutation.mutate(payload)
  }

  function set(field: keyof ChannelFormData, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }))
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }))
  }

  return (
    <Modal open={true} onClose={onClose}>
      <div className="relative bg-white rounded-2xl shadow-xl w-full max-w-md mx-4 sm:mx-0 p-6 modal-panel">
        <div className="flex items-center justify-between mb-5">
          <h2
            className="text-xl text-ink"
            style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
          >
            New Sales Channel
          </h2>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-muted hover:text-ink hover:bg-warm transition-colors"
            aria-label="Close"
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
              placeholder="e.g. Fiverr SEO Gig"
              value={form.name}
              onChange={(e) => set('name', e.target.value)}
              className={inputClass}
            />
            {errors.name && <p className="text-xs text-red-500 mt-1">{errors.name}</p>}
          </div>

          <div>
            <label className={labelClass}>Type *</label>
            <SelectMenu
              value={form.type}
              options={typeOptions}
              onChange={(v) => set('type', v)}
              ariaLabel="Type"
              placeholder="Select type…"
              invalid={!!errors.type}
            />
            {errors.type && <p className="text-xs text-red-500 mt-1">{errors.type}</p>}
          </div>

          <div>
            <label className={labelClass}>Platform *</label>
            <SelectMenu
              value={form.platform}
              options={platformOptions}
              onChange={(v) => set('platform', v)}
              ariaLabel="Platform"
              placeholder="Select platform…"
              invalid={!!errors.platform}
            />
            {errors.platform && <p className="text-xs text-red-500 mt-1">{errors.platform}</p>}
          </div>

          <div>
            <label className={labelClass}>
              URL <span className="normal-case text-muted font-normal">(optional)</span>
            </label>
            <input
              type="url"
              placeholder="https://..."
              value={form.url}
              onChange={(e) => set('url', e.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>
              Owner <span className="normal-case text-muted font-normal">(optional)</span>
            </label>
            <SelectMenu
              value={form.ownerId}
              options={ownerOptions}
              onChange={(v) => set('ownerId', v)}
              ariaLabel="Owner"
              searchable
            />
          </div>

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2.5 text-sm font-medium border border-border rounded-lg text-ink hover:bg-warm transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={createMutation.isPending}
              className="flex-1 px-4 py-2.5 text-sm font-medium bg-accent text-surface rounded-lg hover:bg-accent/90 transition-colors disabled:opacity-60"
            >
              {createMutation.isPending ? 'Creating…' : 'Create Channel'}
            </button>
          </div>
        </form>
      </div>
    </Modal>
  )
}
