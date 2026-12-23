import type { ReactNode } from 'react'
import { useAuthStore } from '@/shared/lib/auth'
import { formatCurrency as defaultFormatCurrency } from '@/shared/lib/format'

const MASK = '••••••'

export function useHideFinance(): boolean {
  return useAuthStore((s) => !!s.user?.hideFinance)
}

interface MoneyProps {
  amount: number | string | null | undefined
  format?: (n: number) => string
  fallback?: string
  className?: string
}

export function Money({
  amount,
  format = defaultFormatCurrency,
  fallback = '',
  className,
}: MoneyProps) {
  const hidden = useHideFinance()
  if (hidden) return <span className={className}>{MASK}</span>

  const n = typeof amount === 'string' ? Number(amount) : amount
  if (n == null || Number.isNaN(n)) return <span className={className}>{fallback}</span>
  return <span className={className}>{format(n)}</span>
}

export function Mask({ children, className }: { children: ReactNode; className?: string }) {
  const hidden = useHideFinance()
  return <span className={className}>{hidden ? MASK : children}</span>
}

export function useMaskCurrency(): (
  amount: number | string | null | undefined,
  options?: { format?: (n: number) => string; fallback?: string },
) => string {
  const hidden = useHideFinance()
  return (amount, options) => {
    if (hidden) return MASK
    const n = typeof amount === 'string' ? Number(amount) : amount
    if (n == null || Number.isNaN(n)) return options?.fallback ?? ''
    return (options?.format ?? defaultFormatCurrency)(n)
  }
}

export function useMaskText(): (text: string) => string {
  const hidden = useHideFinance()
  return (text) => (hidden ? MASK : text)
}

export const FINANCE_MASK = MASK
