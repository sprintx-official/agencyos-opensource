import { useState } from 'react'
import { toast } from 'sonner'
import type { CredentialInfo, CredentialType, VaultEnvironmentInfo } from '@agencyos/types'
import { Modal } from '@/shared/components/modal'
import { inputClass, labelClass } from '@/shared/lib/constants'
import {
  VaultCredentialForm,
  valueFieldsByType,
  createBlankEnvRow,
  type EnvRow,
} from '@/features/projects/components/vault-credential-form'
import type { VaultScope } from '../hooks/use-vault-environments'
import { useCreateCredential, useUpdateCredential } from '../hooks/use-vault-credentials'
import { VaultEnvironmentTagInput } from './vault-environment-tag-input'

interface VaultCredentialDialogProps {
  scope: VaultScope
  environments: VaultEnvironmentInfo[]
  credential: CredentialInfo | null
  defaultEnvironmentId?: string | null
  onClose: () => void
}

export function VaultCredentialDialog({
  scope,
  environments,
  credential,
  defaultEnvironmentId,
  onClose,
}: VaultCredentialDialogProps) {
  const isEdit = !!credential
  const [environmentId, setEnvironmentId] = useState<string | null>(
    credential?.environmentId ?? defaultEnvironmentId ?? null,
  )
  const [formLabel, setFormLabel] = useState(credential?.label ?? '')
  const [formType, setFormType] = useState<CredentialType>(credential?.type ?? 'LOGIN')
  const [source, setSource] = useState(credential?.source ?? '')
  const [formValues, setFormValues] = useState<Record<string, string>>(() => {
    if (!credential) return {}
    const out: Record<string, string> = {}
    for (const [k, v] of Object.entries(credential.value)) out[k] = v || ''
    return out
  })
  const [envRows, setEnvRows] = useState<EnvRow[]>(() => {
    if (credential?.type === 'ENV_VAR') {
      const rows = Object.entries(credential.value).map(([key, value]) => ({
        ...createBlankEnvRow(),
        key,
        value: value ?? '',
      }))
      return rows.length > 0 ? rows : [createBlankEnvRow()]
    }
    return [createBlankEnvRow()]
  })

  const createCredential = useCreateCredential(scope)
  const updateCredential = useUpdateCredential(scope)
  const isSaving = createCredential.isPending || updateCredential.isPending

  function handleTypeChange(t: CredentialType) {
    setFormType(t)
    setFormValues({})
    setEnvRows([createBlankEnvRow()])
  }

  function buildValue(): Record<string, string | null> {
    const value: Record<string, string | null> = {}
    for (const f of valueFieldsByType[formType]) value[f.key] = formValues[f.key] || null
    return value
  }

  function handleSubmit() {
    if (!environmentId) {
      toast.error('Pick an environment')
      return
    }

    if (formType === 'ENV_VAR') {
      if (!formLabel.trim()) {
        toast.error('Name this .env')
        return
      }
      const nonEmpty = envRows.filter((r) => r.key || r.value)
      if (nonEmpty.length === 0) {
        toast.error('Add at least one variable')
        return
      }
      for (const r of nonEmpty) {
        if (!r.key.trim()) return toast.error('Every row needs a key')
        if (!r.value.trim()) return toast.error(`Value required for ${r.key}`)
        if (r.error) return toast.error(`Fix row: ${r.error}`)
      }
      const seen = new Set<string>()
      for (const r of nonEmpty) {
        if (seen.has(r.key)) return toast.error(`Duplicate key: ${r.key}`)
        seen.add(r.key)
      }
      const value: Record<string, string | null> = {}
      for (const r of nonEmpty) value[r.key] = r.value

      if (isEdit && credential) {
        updateCredential.mutate(
          { id: credential.id, environmentId, label: formLabel, type: 'ENV_VAR', value },
          { onSuccess: onClose },
        )
      } else {
        createCredential.mutate(
          {
            environmentId,
            label: formLabel,
            type: 'ENV_VAR',
            value,
            source: source || undefined,
          },
          { onSuccess: onClose },
        )
      }
      return
    }

    if (!formLabel.trim()) {
      toast.error('Label is required')
      return
    }
    if (isEdit && credential) {
      updateCredential.mutate(
        {
          id: credential.id,
          environmentId,
          label: formLabel,
          type: formType,
          value: buildValue(),
          source: source || undefined,
        },
        { onSuccess: onClose },
      )
    } else {
      createCredential.mutate(
        {
          environmentId,
          label: formLabel,
          type: formType,
          value: buildValue(),
          source: source || undefined,
        },
        { onSuccess: onClose },
      )
    }
  }

  return (
    <Modal open onClose={onClose}>
      <div className="bg-white rounded-xl border border-border shadow-lg w-full max-w-2xl mx-4 modal-panel flex flex-col max-h-[calc(100vh-3rem)]">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border shrink-0">
          <h3 className="text-lg" style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}>
            {isEdit ? 'Edit credential' : 'Add credential'}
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

        <div className="p-5 space-y-4 overflow-y-auto">
          <div>
            <label className={labelClass}>Environment</label>
            <VaultEnvironmentTagInput
              scope={scope}
              environments={environments}
              value={environmentId}
              onChange={setEnvironmentId}
            />
          </div>

          <VaultCredentialForm
            editingId={isEdit ? credential.id : null}
            formLabel={formLabel}
            formType={formType}
            formValues={formValues}
            envRows={envRows}
            isSaving={isSaving}
            onLabelChange={setFormLabel}
            onTypeChange={handleTypeChange}
            onValueChange={(key, val) => setFormValues((prev) => ({ ...prev, [key]: val }))}
            onEnvRowsChange={setEnvRows}
            onSubmit={handleSubmit}
            onCancel={onClose}
          />

          {formType !== 'ENV_VAR' && (
            <div>
              <label className={labelClass}>Source (optional)</label>
              <input
                type="text"
                value={source}
                onChange={(e) => setSource(e.target.value)}
                placeholder="e.g. Slack import, manual"
                className={inputClass}
              />
            </div>
          )}
        </div>
      </div>
    </Modal>
  )
}
