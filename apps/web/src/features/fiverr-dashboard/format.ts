export function formatCurrencyCompact(value: number): string {
  const abs = Math.abs(value)
  const formatted = abs >= 1000 ? `$${(abs / 1000).toFixed(1)}K` : `$${Math.round(abs)}`
  return value < 0 ? `-${formatted}` : formatted
}
