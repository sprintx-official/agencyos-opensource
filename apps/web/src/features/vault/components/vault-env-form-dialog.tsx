import { SelectMenu } from '@/shared/components/select-menu'
import { useState } from 'react'
import { toast } from 'sonner'
import type { EnvKind, VaultEnvironmentInfo } from '@agencyos/types'
import { Modal } from '@/shared/components/modal'
import { inputClass, labelClass } from '@/shared/lib/constants'
import {
  useCreateEnvironment,
  useUpdateEnvironment,
  type VaultScope,
} from '../hooks/use-vault-environments'

const KIND_OPTIONS: { value: EnvKind; label: string }[] = [
  { value: 'PROD', label: 'Production' },
  { value: 'STAGING', label: 'Staging' },
  { value: 'DEV', label: 'Development' },
  { value: 'OTHER', label: 'Other' },
]

interface VaultEnvFormDialogProps {
  scope: VaultScope
  env: VaultEnvironmentInfo | null
  onClose: () => void
}

export function VaultEnvFormDialog({ scope, env, onClose }: VaultEnvFormDialogProps) {
  const isEdit = !!env
  const [name, setName] = useState(env?.name ?? '')
  const [kind, setKind] = useState<EnvKind>(env?.kind ?? 'OTHER')
  const [description, setDescription] = useState(env?.description ?? '')
  const [shareWithAllMembers, setShareWithAllMembers] = useState(env?.shareWithAllMembers ?? false)

  const create = useCreateEnvironment(scope)
  const update = useUpdateEnvironment(scope)
  const isSaving = create.isPending || update.isPending

  function handleSubmit() {
    if (!name.trim()) {
      toast.error('Name is required')
      return
    }
    if (isEdit && env) {
      update.mutate(
        {
          id: env.id,
          name: name.trim(),
          kind,
          description: description.trim() || null,
          shareWithAllMembers,
        },
        { onSuccess: onClose },
      )
    } else {
      create.mutate(
        {
          name: name.trim(),
          kind,
          description: description.trim() || undefined,
          shareWithAllMembers,
        },
        { onSuccess: onClose },
      )
    }
  }

  return (
    <Modal open onClose={onClose}>
      <div className="bg-white rounded-xl border border-border shadow-lg w-full max-w-md mx-4 modal-panel">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <h3 className="text-lg" style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}>
            {isEdit ? 'Edit environment' : 'New environment'}
          </h3>
          <button onClick={onClose} className="text-muted hover:text-ink transition-colors">
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div>
            <label className={labelClass}>Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Production"
              className={inputClass}
              autoFocus
            />
          </div>

          <div>
            <label className={labelClass}>Kind</label>
            <SelectMenu value={kind} options={KIND_OPTIONS} onChange={setKind} ariaLabel="Kind" />
          </div>

          <div>
            <label className={labelClass}>Description (optional)</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What is this env for?"
              className={inputClass}
            />
          </div>

          <label className="flex items-center justify-between gap-3 cursor-pointer">
            <div>
              <p className="text-sm text-ink">Share with all project members</p>
              <p className="text-xs text-muted mt-0.5">
                Project members get view-only access automatically.
              </p>
            </div>
            <input
              type="checkbox"
              checked={shareWithAllMembers}
              onChange={(e) => setShareWithAllMembers(e.target.checked)}
              className="h-4 w-4 accent-ink"
            />
          </label>
        </div>

        <div className="flex items-center justify-end gap-2 px-5 py-3 border-t border-border">
          <button
            onClick={onClose}
            type="button"
            className="text-sm text-muted hover:text-ink px-4 py-2 rounded-lg hover:bg-warm transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={isSaving}
            type="button"
            className="bg-ink text-surface text-sm font-medium px-5 py-2 rounded-lg hover:bg-accent transition-colors disabled:opacity-50"
          >
            {isSaving ? 'Saving...' : isEdit ? 'Save changes' : 'Create environment'}
          </button>
        </div>
      </div>
    </Modal>
  )
}
