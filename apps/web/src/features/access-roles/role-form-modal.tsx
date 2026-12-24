import { useState } from 'react'
import {
  MODULES,
  MODULE_KEYS,
  type AccessLevel,
  type AccessRole,
  type ModuleAccess,
  type ModuleKey,
} from '@agencyos/types'
import { ACCESS_ROLE_NAME_MAX, accessRoleSchema } from '@agencyos/validation'
import { Modal } from '@/shared/components/modal'
import { inputClass, labelClass } from '@/shared/lib/constants'
import { useSaveAccessRole } from './hooks'

const GROUPS = ['Work', 'Sales', 'People'] as const

const LEVELS: { value: AccessLevel | 'NONE'; label: string }[] = [
  { value: 'NONE', label: 'None' },
  { value: 'VIEW', label: 'View' },
  { value: 'MANAGE', label: 'Manage' },
]

export function RoleFormModal({ role, onClose }: { role?: AccessRole; onClose: () => void }) {
  const [name, setName] = useState(role?.name ?? '')
  const [modules, setModules] = useState<ModuleAccess>(role?.modules ?? {})
  const [errors, setErrors] = useState<{ name?: string; modules?: string }>({})
  const save = useSaveAccessRole(role?.id, onClose)

  const setLevel = (key: ModuleKey, level: AccessLevel | 'NONE') => {
    setModules((current) => {
      const next = { ...current }
      if (level === 'NONE') delete next[key]
      else next[key] = level
      return next
    })
    setErrors((current) => ({ ...current, modules: undefined }))
  }

  const submit = () => {
    const parsed = accessRoleSchema.safeParse({ name, modules })
    if (parsed.success) return save.mutate(parsed.data)
    const message = (field: string) =>
      parsed.error.issues.find((issue) => issue.path[0] === field)?.message
    setErrors({ name: message('name'), modules: message('modules') })
  }

  return (
    <Modal open onClose={onClose} ariaLabel={role ? 'Edit role' : 'New role'}>
      <form
        onSubmit={(event) => {
          event.preventDefault()
          submit()
        }}
        noValidate
        className="bg-white rounded-xl border border-border shadow-xl w-full max-w-lg modal-panel flex flex-col max-h-[85dvh]"
      >
        <div className="px-6 py-4 border-b border-border">
          <h2 className="text-sm font-semibold text-ink uppercase tracking-wider">
            {role ? 'Edit role' : 'New role'}
          </h2>
        </div>

        <div className="px-6 pt-4 overflow-y-auto">
          <label className={labelClass} htmlFor="access-role-name">
            Role name
          </label>
          <input
            id="access-role-name"
            className={inputClass}
            value={name}
            maxLength={ACCESS_ROLE_NAME_MAX}
            aria-invalid={!!errors.name}
            onChange={(event) => {
              setName(event.target.value)
              setErrors((current) => ({ ...current, name: undefined }))
            }}
          />
          {/* The line is always there, so a message never moves the form. */}
          <p className="h-5 text-xs text-red-600 mt-1">{errors.name}</p>

          {GROUPS.map((group) => (
            <fieldset key={group} className="mb-4">
              <legend className={labelClass}>{group}</legend>
              <div className="divide-y divide-border border border-border rounded-lg">
                {MODULE_KEYS.filter((key) => MODULES[key].group === group).map((key) => (
                  <div key={key} className="flex flex-wrap items-center gap-2 px-3 py-2">
                    <div className="min-w-0 flex-1 basis-40">
                      <p className="text-sm text-ink">{MODULES[key].label}</p>
                      <p className="text-xs text-muted">{MODULES[key].description}</p>
                    </div>
                    <div
                      role="radiogroup"
                      aria-label={`${MODULES[key].label} access`}
                      className="flex rounded-md border border-border overflow-hidden"
                    >
                      {LEVELS.map((level) => {
                        const checked = (modules[key] ?? 'NONE') === level.value
                        return (
                          <button
                            key={level.value}
                            type="button"
                            role="radio"
                            aria-checked={checked}
                            onClick={() => setLevel(key, level.value)}
                            className={`px-2.5 py-1 text-xs transition-colors ${
                              checked ? 'bg-ink text-surface' : 'text-muted hover:bg-warm'
                            }`}
                          >
                            {level.label}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </fieldset>
          ))}
        </div>

        <div className="px-6 py-3 border-t border-border">
          <p className="h-5 text-xs text-red-600">{errors.modules}</p>
          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="text-sm text-muted hover:text-ink transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={save.isPending}
              className="bg-accent text-surface rounded-lg px-5 py-2 text-sm font-medium hover:bg-accent/90 transition-colors disabled:opacity-40"
            >
              {save.isPending ? 'Saving...' : 'Save role'}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  )
}
