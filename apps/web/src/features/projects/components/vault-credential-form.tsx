import { type ClipboardEvent } from 'react'
import type { CredentialType } from '@agencyos/types'
import { inputClass, labelClass } from '@/shared/lib/constants'
import { SelectMenu } from '@/shared/components/select-menu'
import {
  parseEnvBlock,
  looksLikeMultiLineEnvPaste,
  looksLikeSingleLineEnvPaste,
  type ParsedEnvRow,
} from '@/features/projects/lib/env-parser'

const credentialTypes: CredentialType[] = [
  'API_KEY',
  'LOGIN',
  'URL',
  'DATABASE',
  'SSH_KEY',
  'ENV_VAR',
  'OTHER',
]

export const valueFieldsByType: Record<CredentialType, { key: string; label: string }[]> = {
  LOGIN: [
    { key: 'username', label: 'Username' },
    { key: 'password', label: 'Password' },
    { key: 'url', label: 'URL' },
  ],
  API_KEY: [
    { key: 'provider', label: 'Provider' },
    { key: 'key', label: 'Key' },
  ],
  URL: [
    { key: 'url', label: 'URL' },
    { key: 'notes', label: 'Notes' },
  ],
  DATABASE: [
    { key: 'host', label: 'Host' },
    { key: 'port', label: 'Port' },
    { key: 'user', label: 'User' },
    { key: 'password', label: 'Password' },
    { key: 'database', label: 'Database' },
  ],
  SSH_KEY: [
    { key: 'host', label: 'Host' },
    { key: 'user', label: 'User' },
    { key: 'key', label: 'Key' },
  ],
  ENV_VAR: [
    { key: 'key', label: 'Key' },
    { key: 'value', label: 'Value' },
  ],
  OTHER: [{ key: 'notes', label: 'Notes' }],
}

const maskedFieldKeys = new Set(['password', 'key'])

function isMaskedField(type: CredentialType, fieldKey: string): boolean {
  if (type === 'ENV_VAR') return false
  return maskedFieldKeys.has(fieldKey)
}

export interface EnvRow extends ParsedEnvRow {
  id: string
}

interface VaultCredentialFormProps {
  editingId: string | null
  formLabel: string
  formType: CredentialType
  formValues: Record<string, string>
  envRows: EnvRow[]
  isSaving: boolean
  onLabelChange: (v: string) => void
  onTypeChange: (v: CredentialType) => void
  onValueChange: (key: string, value: string) => void
  onEnvRowsChange: (rows: EnvRow[]) => void
  onSubmit: () => void
  onCancel: () => void
}

function newEnvRowId(): string {
  return `row_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
}

export function createBlankEnvRow(): EnvRow {
  return { id: newEnvRowId(), key: '', value: '' }
}

function rowsFromParsed(parsed: ParsedEnvRow[]): EnvRow[] {
  return parsed.map((r) => ({ ...r, id: newEnvRowId() }))
}

export function VaultCredentialForm({
  editingId,
  formLabel,
  formType,
  formValues,
  envRows,
  isSaving,
  onLabelChange,
  onTypeChange,
  onValueChange,
  onEnvRowsChange,
  onSubmit,
  onCancel,
}: VaultCredentialFormProps) {
  const isEnvVar = formType === 'ENV_VAR'

  function handleKeyPaste(rowIndex: number, e: ClipboardEvent<HTMLInputElement>) {
    const text = e.clipboardData.getData('text')
    if (!text) return

    if (looksLikeMultiLineEnvPaste(text)) {
      e.preventDefault()
      const parsed = rowsFromParsed(parseEnvBlock(text))
      if (parsed.length === 0) return
      const above = envRows.slice(0, rowIndex).filter((r) => r.key || r.value)
      const below = envRows.slice(rowIndex + 1).filter((r) => r.key || r.value)
      onEnvRowsChange([...above, ...parsed, ...below])
      return
    }

    if (looksLikeSingleLineEnvPaste(text)) {
      e.preventDefault()
      const parsed = parseEnvBlock(text)[0]
      if (!parsed) return
      const next = [...envRows]
      next[rowIndex] = {
        ...next[rowIndex],
        key: parsed.key,
        value: parsed.value,
        error: parsed.error,
      }
      onEnvRowsChange(next)
    }
  }

  function updateEnvRow(rowIndex: number, patch: Partial<EnvRow>) {
    const next = [...envRows]
    next[rowIndex] = { ...next[rowIndex], ...patch, error: undefined }
    onEnvRowsChange(next)
  }

  function removeEnvRow(rowIndex: number) {
    if (envRows.length === 1) {
      onEnvRowsChange([createBlankEnvRow()])
      return
    }
    onEnvRowsChange(envRows.filter((_, i) => i !== rowIndex))
  }

  function addEnvRow() {
    onEnvRowsChange([...envRows, createBlankEnvRow()])
  }

  return (
    <div className="bg-white border border-border rounded-xl p-5 mb-4">
      <div className="flex items-center justify-between mb-4">
        <p className="text-sm font-medium text-ink">
          {editingId ? 'Edit Credential' : 'New Credential'}
        </p>
        <button onClick={onCancel} className="text-muted hover:text-ink transition-colors p-1">
          <svg
            width="14"
            height="14"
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

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
        <div>
          <label className={labelClass}>{isEnvVar ? 'Name' : 'Label'}</label>
          <input
            type="text"
            value={formLabel}
            onChange={(e) => onLabelChange(e.target.value)}
            placeholder={isEnvVar ? 'e.g. Backend .env' : 'e.g. Production DB'}
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass}>Type</label>
          <SelectMenu
            ariaLabel="Credential type"
            value={formType}
            onChange={onTypeChange}
            options={credentialTypes.map((t) => ({ value: t, label: t.replace(/_/g, ' ') }))}
            disabled={!!editingId}
          />
        </div>
      </div>

      {isEnvVar ? (
        <div className="space-y-2 mb-4">
          {envRows.map((row, i) => (
            <div key={row.id} className="space-y-1">
              <div className="grid grid-cols-[1fr_1fr_auto] gap-2 items-center">
                <input
                  type="text"
                  value={row.key}
                  onChange={(e) => updateEnvRow(i, { key: e.target.value })}
                  onPaste={(e) => handleKeyPaste(i, e)}
                  placeholder="KEY_NAME"
                  className={inputClass + ' font-mono text-xs'}
                  autoComplete="off"
                  spellCheck={false}
                />
                <input
                  type="password"
                  value={row.value}
                  onChange={(e) => updateEnvRow(i, { value: e.target.value })}
                  placeholder="value"
                  className={inputClass + ' font-mono text-xs'}
                  autoComplete="off"
                  spellCheck={false}
                />
                <button
                  onClick={() => removeEnvRow(i)}
                  className="text-muted hover:text-tag-red-text p-1.5 transition-colors"
                  title="Remove row"
                  type="button"
                >
                  <svg
                    width="14"
                    height="14"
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
              {row.error && <p className="text-[11px] text-tag-red-text pl-1">{row.error}</p>}
            </div>
          ))}
          <button
            onClick={addEnvRow}
            type="button"
            className="text-xs text-muted hover:text-ink flex items-center gap-1 mt-2"
          >
            <svg
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            Add row
          </button>
          <p className="text-[11px] text-muted mt-2">
            Tip: paste a multi-line <code className="font-mono">.env</code> block into any key
            field.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
          {valueFieldsByType[formType].map((field) => (
            <div key={field.key}>
              <label className={labelClass}>{field.label}</label>
              <input
                type={isMaskedField(formType, field.key) ? 'password' : 'text'}
                value={formValues[field.key] || ''}
                onChange={(e) => onValueChange(field.key, e.target.value)}
                placeholder={field.label}
                className={inputClass}
                autoComplete="off"
              />
            </div>
          ))}
        </div>
      )}

      <div className="flex items-center justify-end gap-2">
        <button
          onClick={onCancel}
          className="text-sm text-muted hover:text-ink px-4 py-2 rounded-lg hover:bg-warm transition-colors"
          type="button"
        >
          Cancel
        </button>
        <button
          onClick={onSubmit}
          disabled={isSaving}
          type="button"
          className="flex items-center gap-2 bg-ink text-surface text-sm font-medium px-5 py-2 rounded-lg hover:bg-accent transition-colors disabled:opacity-50"
        >
          {isSaving
            ? 'Saving...'
            : editingId
              ? 'Save Changes'
              : isEnvVar
                ? 'Save .env'
                : 'Save Credential'}
        </button>
      </div>
    </div>
  )
}
