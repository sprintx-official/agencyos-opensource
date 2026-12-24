import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { fetchDashboard, retryExtraction } from '../../api'

export function RecentFailuresCard() {
  const qc = useQueryClient()
  const q = useQuery({
    queryKey: ['file-intelligence', 'dashboard'],
    queryFn: fetchDashboard,
    refetchInterval: 30000,
  })
  const retry = useMutation({
    mutationFn: (attachmentId: string) => retryExtraction(attachmentId),
    onSuccess: () => {
      toast.success('Re-queued')
      qc.invalidateQueries({ queryKey: ['file-intelligence', 'dashboard'] })
    },
    onError: (err) => toast.error((err as Error).message),
  })

  const failures = q.data?.recentFailures ?? []
  if (failures.length === 0) {
    return (
      <section className="bg-white border border-border rounded-xl p-5">
        <h2 className="text-sm font-medium text-ink mb-3">Recent failures</h2>
        <div className="text-sm text-muted">No failed extractions in the last 24h.</div>
      </section>
    )
  }
  return (
    <section className="bg-white border border-border rounded-xl p-5">
      <h2 className="text-sm font-medium text-ink mb-3">Recent failures ({failures.length})</h2>
      <ul className="text-sm divide-y divide-border">
        {failures.map((f) => (
          <li key={f.attachmentId} className="py-2 flex items-center justify-between">
            <div className="min-w-0">
              <div className="text-ink truncate">{f.attachment.fileName}</div>
              <div className="text-xs text-muted">
                {f.errorCode}: {f.errorMessage}
              </div>
            </div>
            <button
              data-manage="files"
              onClick={() => retry.mutate(f.attachmentId)}
              disabled={retry.isPending}
              className="text-sm border border-border rounded px-2 py-1 hover:bg-surface"
            >
              Retry
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
