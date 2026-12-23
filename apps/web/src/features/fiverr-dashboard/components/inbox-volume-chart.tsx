import { useMemo } from 'react'
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { FiverrInboxVolume } from '../use-fiverr-dashboard'

interface InboxVolumeChartProps {
  data: FiverrInboxVolume | undefined
  loading: boolean
}

export function InboxVolumeChart({ data, loading }: InboxVolumeChartProps) {
  const points = useMemo(
    () =>
      (data?.points ?? []).map((point) => ({
        ...point,
        label: new Date(`${point.date}T00:00:00.000Z`).toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
        }),
      })),
    [data],
  )

  if (loading || !data) {
    return <div className="bg-white border border-border rounded-xl p-5 h-96 animate-pulse" />
  }

  if (!points.some((point) => point.count > 0)) {
    return (
      <section className="bg-white border border-border rounded-xl p-5 h-96">
        <h3
          className="text-lg text-ink"
          style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
        >
          Inbox Volume
        </h3>
        <p className="text-xs text-muted mt-0.5">Daily Fiverr conversations first contacted</p>
        <div className="h-72 flex items-center justify-center text-sm text-muted">
          No Fiverr conversations were first contacted in this range.
        </div>
      </section>
    )
  }

  return (
    <section className="bg-white border border-border rounded-xl p-5">
      <div className="mb-4">
        <h3
          className="text-lg text-ink"
          style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
        >
          Inbox Volume
        </h3>
        <p className="text-xs text-muted mt-0.5">Daily Fiverr conversations first contacted</p>
      </div>
      <div className="h-72 -ml-2">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={points} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fill: 'var(--color-muted)', fontSize: 11 }}
              tickLine={false}
              axisLine={{ stroke: 'var(--color-border)' }}
            />
            <YAxis
              allowDecimals={false}
              tick={{ fill: 'var(--color-muted)', fontSize: 11 }}
              tickLine={false}
              axisLine={false}
            />
            <Tooltip content={<InboxVolumeTooltip />} cursor={{ stroke: 'var(--color-border)' }} />
            <Line
              type="monotone"
              dataKey="count"
              name="Conversations"
              stroke="var(--color-accent)"
              strokeWidth={2}
              dot={{ r: 3, fill: 'var(--color-accent)', strokeWidth: 0 }}
              activeDot={{ r: 4 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </section>
  )
}

interface InboxVolumeTooltipProps {
  active?: boolean
  payload?: Array<{ value: number; payload: { date: string } }>
}

function InboxVolumeTooltip({ active, payload }: InboxVolumeTooltipProps) {
  if (!active || !payload?.length) return null
  const point = payload[0]
  const date = new Date(`${point.payload.date}T00:00:00.000Z`).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })

  return (
    <div className="bg-white border border-border rounded-md px-3 py-2 shadow-md text-xs">
      <p className="font-medium text-ink mb-1">{date}</p>
      <div className="flex items-center gap-2">
        <span className="w-2 h-2 rounded-full bg-accent" />
        <span className="text-muted">Conversations</span>
        <span className="font-medium text-ink ml-auto">{point.value}</span>
      </div>
    </div>
  )
}
