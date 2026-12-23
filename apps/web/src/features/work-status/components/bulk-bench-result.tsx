import { CheckCircle2, AlertTriangle } from 'lucide-react'
import type { BulkBenchConfirmResult, BulkBenchPreview } from '@agencyos/types'

interface BulkBenchResultProps {
  result: BulkBenchConfirmResult
  preview: BulkBenchPreview
}

export function BulkBenchResult({ result, preview }: BulkBenchResultProps) {
  const completed = result.created + result.approved
  const skipped = result.results.filter((row) => row.outcome === 'SKIPPED')
  const rowMap = new Map(
    preview.rows.map((row) => [row.requestId ?? `${row.user.id}:${row.date}`, row]),
  )

  return (
    <div>
      <div className="rounded-xl border border-tag-green-text/20 bg-tag-green p-4">
        <div className="flex items-center gap-2 text-tag-green-text">
          <CheckCircle2 size={18} />
          <p className="font-semibold">
            {completed} bench {completed === 1 ? 'entry' : 'entries'} completed
          </p>
        </div>
        <p className="mt-1 text-xs text-tag-green-text/80">
          {result.created} submitted for approval · {result.approved} approved
        </p>
      </div>

      {skipped.length > 0 && (
        <div className="mt-4 rounded-xl border border-tag-amber-text/20 bg-tag-amber p-4">
          <div className="flex items-center gap-2 text-tag-amber-text">
            <AlertTriangle size={18} />
            <p className="font-semibold">{skipped.length} entries skipped</p>
          </div>
          <div className="mt-3 max-h-56 divide-y divide-tag-amber-text/10 overflow-y-auto">
            {skipped.map((item) => {
              const row = rowMap.get(item.requestId ?? `${item.userId}:${item.date}`)
              return (
                <div key={item.requestId ?? `${item.userId}:${item.date}`} className="py-2 text-xs">
                  <p className="font-medium text-ink">
                    {row ? `${row.user.firstName} ${row.user.lastName}` : item.userId} · {item.date}
                  </p>
                  <p className="text-tag-amber-text">{item.message}</p>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
