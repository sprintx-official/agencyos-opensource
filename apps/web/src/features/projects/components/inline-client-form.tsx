import { useState } from 'react'
import { extractErrorMessage } from '@/shared/lib/api'
import { useQuickCreateAccount } from '../api/projects'
import { COUNTRIES } from '@/shared/lib/countries'

const miniInputClass =
  'w-full px-2.5 py-1.5 border border-border rounded-md text-sm text-ink placeholder-muted bg-white outline-none focus:ring-1 focus:ring-ink/20 focus:border-ink/40 transition-all'
const miniLabelClass = 'block text-[10px] font-medium text-muted mb-1 uppercase tracking-wider'

interface InlineClientFormProps {
  onCreated: (opt: { value: string; label: string; subtitle?: string }) => void
  onCancel: () => void
}

export function InlineClientForm({ onCreated, onCancel }: InlineClientFormProps) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [country, setCountry] = useState('')
  const quickCreate = useQuickCreateAccount()
  const submitting = quickCreate.isPending
  const [error, setError] = useState('')

  async function handleSubmit() {
    if (!name.trim() || !country.trim()) {
      setError('Name and country are required')
      return
    }
    setError('')
    try {
      const newAccount = await quickCreate.mutateAsync({
        name: name.trim(),
        country: country.trim(),
        ...(email.trim() && { email: email.trim() }),
      })
      onCreated({ value: newAccount.id, label: newAccount.name })
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to create account'))
    }
  }

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className={miniLabelClass}>Name *</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Account name"
            className={miniInputClass}
            autoFocus
          />
        </div>
        <div>
          <label className={miniLabelClass}>Email</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="email@example.com"
            className={miniInputClass}
          />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className={miniLabelClass}>Country *</label>
          <input
            type="text"
            value={country}
            onChange={(e) => setCountry(e.target.value)}
            placeholder="Select country"
            list="inline-countries"
            className={miniInputClass}
          />
          <datalist id="inline-countries">
            {COUNTRIES.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </div>
      </div>
      {error && <p className="text-xs text-tag-red-text">{error}</p>}
      <div className="flex items-center justify-end gap-2 pt-1">
        <button
          type="button"
          onClick={onCancel}
          className="text-xs text-muted hover:text-ink px-2 py-1 rounded transition-colors"
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={submitting}
          onClick={handleSubmit}
          className="text-xs font-medium bg-ink text-surface px-3 py-1.5 rounded-md hover:bg-accent transition-colors disabled:opacity-50"
        >
          {submitting ? 'Creating...' : 'Create Account'}
        </button>
      </div>
    </div>
  )
}
