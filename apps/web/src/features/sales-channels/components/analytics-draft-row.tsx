import { DateInput } from '@/shared/components/date-time-picker/date-input'
import { Check, X } from 'lucide-react'
import { Mask } from '@/shared/components/money'

export interface AnalyticsDraft {
  date: string
  impressions: string
  clicks: string
  conversions: string
  spend: string
}

interface Props {
  draft: AnalyticsDraft
  pending: boolean
  onChange: (field: keyof AnalyticsDraft, value: string) => void
  onSave: () => void
  onClear: () => void
}

export function AnalyticsDraftRow({ draft, pending, onChange, onSave, onClear }: Props) {
  return (
    <tr data-row="new-analytics" className="bg-warm/10">
      <td className="px-5 py-3">
        <DateInput
          type="date"
          name="date"
          value={draft.date}
          onChange={(event) => onChange('date', event.target.value)}
          className="w-full min-w-0 max-w-full bg-transparent text-sm text-ink outline-none border-b border-transparent focus:border-ink/30 py-1"
        />
      </td>
      {(['impressions', 'clicks'] as const).map((field) => (
        <td key={field} className="px-5 py-3">
          <DraftNumberInput
            name={field}
            value={draft[field]}
            onChange={(value) => onChange(field, value)}
          />
        </td>
      ))}
      <td className="px-5 py-3 text-right text-muted">—</td>
      <td className="px-5 py-3">
        <DraftNumberInput
          name="conversions"
          value={draft.conversions}
          onChange={(value) => onChange('conversions', value)}
        />
      </td>
      <td className="px-5 py-3">
        <Mask className="block w-full">
          <DraftNumberInput
            name="spend"
            value={draft.spend}
            onChange={(value) => onChange('spend', value)}
            decimal
          />
        </Mask>
      </td>
      <td className="px-3 py-2">
        <div className="flex items-center justify-end gap-1">
          <button
            data-manage="salesChannels"
            type="button"
            aria-label="Save analytics entry"
            title="Save entry"
            onClick={onSave}
            disabled={pending}
            className="w-9 h-9 inline-flex items-center justify-center rounded-lg border border-border text-green-700 hover:bg-green-50 disabled:opacity-40 transition-colors"
          >
            <Check size={17} />
          </button>
          <button
            type="button"
            aria-label="Clear analytics entry"
            title="Clear entry"
            onClick={onClear}
            disabled={pending}
            className="w-9 h-9 inline-flex items-center justify-center rounded-lg border border-border text-ink hover:bg-warm disabled:opacity-40 transition-colors"
          >
            <X size={17} />
          </button>
        </div>
      </td>
    </tr>
  )
}

function DraftNumberInput({
  name,
  value,
  onChange,
  decimal,
}: {
  name: keyof Pick<AnalyticsDraft, 'impressions' | 'clicks' | 'conversions' | 'spend'>
  value: string
  onChange: (value: string) => void
  decimal?: boolean
}) {
  return (
    <input
      type="number"
      name={name}
      min="0"
      step={decimal ? '0.01' : '1'}
      placeholder={decimal ? '0.00' : '0'}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className="w-full min-w-0 max-w-full bg-transparent text-right text-sm text-ink outline-none border-b border-transparent focus:border-ink/30 py-1 tabular-nums"
    />
  )
}
