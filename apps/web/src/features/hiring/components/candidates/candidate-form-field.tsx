import type { ReactNode } from 'react'
import { labelClass } from '@/shared/lib/constants'

export function CandidateFormField({
  label,
  required,
  error,
  children,
}: {
  label: string
  required?: boolean
  error?: string
  children: ReactNode
}) {
  return (
    <div>
      <label className={labelClass}>
        {label}
        {required && <span className="text-muted"> *</span>}
      </label>
      {children}
      {error && <p className="text-xs text-red-500 mt-1">{error}</p>}
    </div>
  )
}
