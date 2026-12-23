import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { ChannelAnalytics } from '@agencyos/types'
import {
  formatCtr,
  normalizeAnalyticsRows,
  type AnalyticsChartRow,
} from '../sales-channel-analytics'

export function AnalyticsBarChart({ data }: { data: ChannelAnalytics[] }) {
  if (data.length === 0) {
    return (
      <div className="flex h-40 items-center justify-center text-sm text-muted">
        No data for this period.
      </div>
    )
  }

  const rows = normalizeAnalyticsRows(data)
  const minWidth = Math.max(640, rows.length * 32)

  return (
    <div>
      <div className="overflow-x-auto pb-2">
        <div className="h-72" style={{ minWidth }}>
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={rows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fill: 'var(--color-muted)', fontSize: 11 }}
                tickLine={false}
                axisLine={{ stroke: 'var(--color-border)' }}
                interval="preserveStartEnd"
                minTickGap={24}
              />
              <YAxis
                yAxisId="impressions"
                tick={{ fill: 'var(--color-muted)', fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                allowDecimals={false}
                width={44}
              />
              <YAxis
                yAxisId="clicks"
                orientation="right"
                tick={{ fill: 'var(--color-muted)', fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                allowDecimals={false}
                width={36}
              />
              <Tooltip content={<AnalyticsChartTooltip />} cursor={{ fill: 'var(--color-warm)' }} />
              <Bar
                yAxisId="impressions"
                dataKey="impressions"
                name="Impressions"
                fill="#bfd7ff"
                radius={[4, 4, 0, 0]}
                maxBarSize={28}
              />
              <Line
                yAxisId="clicks"
                type="monotone"
                dataKey="clicks"
                name="Clicks"
                stroke="#45c97a"
                strokeWidth={2.5}
                dot={{ r: 3, fill: '#45c97a', strokeWidth: 0 }}
                activeDot={{ r: 5, fill: '#45c97a', stroke: '#ffffff', strokeWidth: 2 }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>
      <div className="mt-2 flex items-center gap-4 text-xs text-muted">
        <ChartLegend label="Impressions · left axis" color="#bfd7ff" square />
        <ChartLegend label="Clicks · right axis" color="#45c97a" />
      </div>
    </div>
  )
}

interface AnalyticsChartTooltipProps {
  active?: boolean
  payload?: Array<{ payload: AnalyticsChartRow }>
}

export function AnalyticsChartTooltip({ active, payload }: AnalyticsChartTooltipProps) {
  const row = payload?.[0]?.payload
  if (!active || !row) return null

  return (
    <div className="rounded-md border border-border bg-white px-3 py-2 text-xs shadow-md">
      <p className="mb-1 font-medium text-ink">{row.label}</p>
      <TooltipRow label="Impressions" value={row.impressions.toLocaleString()} />
      <TooltipRow label="Clicks" value={row.clicks.toLocaleString()} />
      <TooltipRow label="CTR" value={formatCtr(row.clicks, row.impressions)} />
    </div>
  )
}

function TooltipRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex min-w-32 items-center justify-between gap-4">
      <span className="text-muted">{label}</span>
      <span className="font-medium text-ink">{value}</span>
    </div>
  )
}

function ChartLegend({
  label,
  color,
  square = false,
}: {
  label: string
  color: string
  square?: boolean
}) {
  return (
    <div className="flex items-center gap-1.5">
      <span
        className={square ? 'h-3 w-3 rounded-sm' : 'h-0.5 w-4 rounded-full'}
        style={{ backgroundColor: color }}
      />
      <span>{label}</span>
    </div>
  )
}
