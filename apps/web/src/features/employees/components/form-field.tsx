import type { ReactNode } from 'react'

type Props = {
  label: string
  hint?: string
  children: ReactNode
  className?: string
}

export function FormField({ label, hint, children, className = '' }: Props) {
  return (
    <label className={`block text-xs font-medium text-muted ${className}`}>
      <span>{label}</span>
      <span className="mt-1 block">{children}</span>
      {hint ? <span className="mt-1 block text-[11px] font-normal leading-4">{hint}</span> : null}
    </label>
  )
}
