import { DateInput } from '@/shared/components/date-time-picker/date-input'
import { useEffect, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { startBackfill } from '../../api'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function isValidUuidOrEmpty(v: string): boolean {
  return v === '' || UUID_RE.test(v)
}

export function BackfillCard() {
  const qc = useQueryClient()
  const [accountId, setAccountId] = useState('')
  const [projectId, setProjectId] = useState('')
  const [mimeType, setMimeType] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [confirm, setConfirm] = useState(false)

  const accountIdOk = isValidUuidOrEmpty(accountId)
  const projectIdOk = isValidUuidOrEmpty(projectId)
  const datesOk = !dateFrom || !dateTo || dateFrom <= dateTo
  const formValid = accountIdOk && projectIdOk && datesOk

  const run = useMutation({
    mutationFn: () =>
      startBackfill({
        accountId: accountId || undefined,
        projectId: projectId || undefined,
        mimeType: mimeType || undefined,
        dateFrom: dateFrom ? new Date(dateFrom).toISOString() : undefined,
        dateTo: dateTo ? new Date(dateTo).toISOString() : undefined,
      }),
    onSuccess: ({ queued }) => {
      toast.success(`Backfill queued: ${queued} files`)
      qc.invalidateQueries({ queryKey: ['file-intelligence', 'dashboard'] })
      setConfirm(false)
    },
    onError: (err) => {
      toast.error((err as Error).message)
      setConfirm(false)
    },
  })

  useEffect(() => {
    if (!confirm || run.isPending) return
    const t = setTimeout(() => setConfirm(false), 3000)
    return () => clearTimeout(t)
  }, [confirm, run.isPending])

  const onClick = () => {
    if (!formValid) return
    if (!confirm) {
      setConfirm(true)
      return
    }
    run.mutate()
  }

  return (
    <section className="bg-white border border-border rounded-xl p-5">
      <h2 className="text-sm font-medium text-ink mb-3">Backfill</h2>
      <p className="text-sm text-muted mb-3">
        Queue extraction for any historical files not yet extracted (or that previously failed).
        Filter by scope.
      </p>
      <div className="grid grid-cols-2 gap-3 text-sm">
        <Input
          label="Account ID (uuid, optional)"
          value={accountId}
          onChange={setAccountId}
          error={!accountIdOk ? 'Not a valid UUID' : undefined}
        />
        <Input
          label="Project ID (uuid, optional)"
          value={projectId}
          onChange={setProjectId}
          error={!projectIdOk ? 'Not a valid UUID' : undefined}
        />
        <Input label="Mime type (optional)" value={mimeType} onChange={setMimeType} />
        <div />
        <Input label="From date" type="date" value={dateFrom} onChange={setDateFrom} />
        <Input
          label="To date"
          type="date"
          value={dateTo}
          onChange={setDateTo}
          error={!datesOk ? 'To date must be after From date' : undefined}
        />
      </div>
      <div className="mt-4">
        <button
          data-manage="files"
          onClick={onClick}
          disabled={run.isPending || !formValid}
          className={
            confirm
              ? 'text-sm rounded-md px-4 py-2 border border-accent text-accent hover:bg-accent/5 disabled:opacity-50'
              : 'text-sm rounded-md px-4 py-2 bg-accent text-white hover:bg-ink disabled:opacity-50'
          }
        >
          {run.isPending ? 'Queuing…' : confirm ? 'Click again to confirm' : 'Start backfill'}
        </button>
      </div>
    </section>
  )
}

function Input({
  label,
  value,
  onChange,
  type = 'text',
  error,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  type?: string
  error?: string
}) {
  const Field = type === 'date' ? DateInput : 'input'
  return (
    <label className="block">
      <span className="block text-xs uppercase tracking-wide text-muted mb-1">{label}</span>
      <Field
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`w-full border rounded-md px-2 py-1.5 text-sm ${
          error ? 'border-tag-red-text' : 'border-border'
        }`}
      />
      {error && <span className="block text-xs text-tag-red-text mt-1">{error}</span>}
    </label>
  )
}
