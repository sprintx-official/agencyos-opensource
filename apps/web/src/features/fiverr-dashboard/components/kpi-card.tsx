import type { Kpi } from '../types'
import { formatCurrencyCompact } from '../format'
import { useHideFinance, useMaskCurrency, FINANCE_MASK } from '@/shared/components/money'

function formatValue(value: number | null, format: Kpi['format']): string {
  if (value === null) return '—'
  if (format === 'percent') return `${value}%`
  if (format === 'currency') return formatCurrencyCompact(value)
  return value.toLocaleString()
}

function toneClass(tone: Kpi['tone']): string {
  if (tone === 'positive') return 'text-tag-green-text'
  if (tone === 'negative') return 'text-destructive'
  return 'text-ink'
}

export function KpiCard<M extends string>({
  kpi,
  onDrilldown,
  isClickable,
}: {
  kpi: Kpi
  onDrilldown?: (metric: M) => void
  isClickable?: (kpi: Kpi) => M | null
}) {
  const valueClass = toneClass(kpi.tone)
  const hideFinance = useHideFinance()
  const maskCurrency = useMaskCurrency()
  const displayValue =
    hideFinance && kpi.format === 'currency' && kpi.value !== null
      ? FINANCE_MASK
      : formatValue(kpi.value, kpi.format)
  const metric = isClickable?.(kpi) ?? null
  const clickable = metric !== null && onDrilldown !== undefined

  return (
    <button
      type="button"
      disabled={!clickable}
      onClick={clickable ? () => onDrilldown!(metric) : undefined}
      className={`bg-white border border-border rounded-xl p-5 flex flex-col text-left ${
        clickable ? 'cursor-pointer hover:border-ink/30 transition-colors' : 'cursor-default'
      }`}
    >
      <div className="flex items-center justify-between gap-2 w-full">
        <p className="text-xs text-muted uppercase tracking-wider font-medium whitespace-nowrap">
          {kpi.label}
        </p>
        {kpi.delta && <DeltaPill delta={kpi.delta} />}
      </div>
      <p className={`text-4xl font-semibold mt-3 ${valueClass}`}>{displayValue}</p>
      {kpi.subtitle && <p className="text-xs text-muted mt-2">{kpi.subtitle}</p>}
      {kpi.subtitleMoney && (
        <p className="text-xs text-muted mt-2">
          {maskCurrency(kpi.subtitleMoney.amount, { format: formatCurrencyCompact })}{' '}
          {kpi.subtitleMoney.suffix}
        </p>
      )}
    </button>
  )
}

function DeltaPill({ delta }: { delta: NonNullable<Kpi['delta']> }) {
  const { value, trend, unit } = delta
  const styles =
    trend === 'up'
      ? 'bg-tag-green text-tag-green-text'
      : trend === 'down'
        ? 'bg-tag-red text-tag-red-text'
        : 'bg-warm text-muted'
  const arrow = trend === 'up' ? '▲' : trend === 'down' ? '▼' : '→'
  const suffix = unit === 'points' ? 'pp' : '%'
  return (
    <span
      title={`${delta.helper}${unit === 'points' ? ' (percentage points)' : ''}`}
      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium ${styles}`}
    >
      <span>{arrow}</span>
      <span>
        {Math.abs(value)}
        {suffix}
      </span>
    </span>
  )
}
