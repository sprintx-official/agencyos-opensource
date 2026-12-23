import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useMaskText } from '@/shared/components/money'
import type { DealSizeBucket } from '../types'

interface DealSizeDistributionProps {
  buckets: DealSizeBucket[]
  totalDealsTracked: number
  loading?: boolean
}

export function DealSizeDistribution({
  buckets,
  totalDealsTracked,
  loading,
}: DealSizeDistributionProps) {
  const maskText = useMaskText()
  if (loading) {
    return <div className="bg-white border border-border rounded-xl p-5 h-72 animate-pulse" />
  }

  const data = [...buckets].reverse().map((b) => ({ label: maskText(b.label), count: b.count }))

  return (
    <div className="bg-white border border-border rounded-xl p-5">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3
            className="text-lg text-ink"
            style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
          >
            Deal Size Distribution
          </h3>
          <p className="text-xs text-muted mt-0.5">How tracked deals split across budget buckets</p>
        </div>
        <div className="text-xs text-muted">
          <span className="text-ink font-medium">{totalDealsTracked.toLocaleString()}</span> deals
          tracked
        </div>
      </div>
      <div className="h-56">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            layout="vertical"
            margin={{ top: 4, right: 24, left: 8, bottom: 0 }}
            barCategoryGap={6}
          >
            <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" horizontal={false} />
            <XAxis
              type="number"
              tick={{ fill: 'var(--color-muted)', fontSize: 11 }}
              tickLine={false}
              axisLine={{ stroke: 'var(--color-border)' }}
              allowDecimals={false}
            />
            <YAxis
              type="category"
              dataKey="label"
              width={88}
              tick={{ fill: 'var(--color-muted)', fontSize: 12 }}
              tickLine={false}
              axisLine={false}
            />
            <Tooltip content={<BarTooltip />} cursor={{ fill: 'var(--color-warm)' }} />
            <Bar dataKey="count" fill="var(--color-tag-blue-text)" radius={[0, 4, 4, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}

interface BarTooltipProps {
  active?: boolean
  payload?: Array<{ value: number; payload: { label: string } }>
}

function BarTooltip({ active, payload }: BarTooltipProps) {
  if (!active || !payload?.length) return null
  const entry = payload[0]
  return (
    <div className="bg-white border border-border rounded-md px-3 py-2 shadow-md text-xs">
      <p className="font-medium text-ink">{entry.payload.label}</p>
      <p className="text-muted mt-0.5">
        <span className="text-ink font-medium">{entry.value}</span> deals
      </p>
    </div>
  )
}
