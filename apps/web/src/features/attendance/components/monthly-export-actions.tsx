import { useState } from 'react'
import { toast } from 'sonner'
import type { TeamMonthlyDTO } from '@agencyos/types'
import { usePolicy } from '@/shared/hooks/use-policy'

export function MonthlyExportActions({ data }: { data: TeamMonthlyDTO | undefined }) {
  const [busy, setBusy] = useState(false)
  const { timezone } = usePolicy()
  async function download(format: 'xlsx' | 'csv') {
    if (!data || busy) return
    setBusy(true)
    try {
      const { buildMonthlyExport, monthlyExportCsv } =
        await import('../lib/monthly-attendance-export')
      const report = buildMonthlyExport(data, timezone)
      const content =
        format === 'csv'
          ? monthlyExportCsv(report)
          : Uint8Array.from(
              (await import('../lib/monthly-attendance-workbook')).monthlyAttendanceWorkbook(
                report,
              ),
            )
      const url = URL.createObjectURL(
        new Blob([content], {
          type:
            format === 'csv'
              ? 'text/csv;charset=utf-8'
              : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        }),
      )
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = `attendance-${data.month}.${format}`
      anchor.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch {
      toast.error('Could not export attendance. Please try again.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="flex items-center gap-2">
      {(['xlsx', 'csv'] as const).map((format) => (
        <button
          key={format}
          type="button"
          disabled={busy || !data?.users.length}
          onClick={() => void download(format)}
          className="rounded border border-border px-3 py-1 text-xs text-ink hover:bg-warm disabled:opacity-40 cursor-pointer disabled:cursor-default"
        >
          {busy ? 'Exporting…' : format === 'xlsx' ? 'Export Excel' : 'CSV'}
        </button>
      ))}
    </div>
  )
}
