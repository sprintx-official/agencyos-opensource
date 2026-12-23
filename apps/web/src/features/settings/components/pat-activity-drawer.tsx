import { Modal } from '@/shared/components/modal'
import { X } from 'lucide-react'
import { usePatActivity } from '../hooks/use-pats'

interface Props {
  patId: string | null
  patName: string
  open: boolean
  onClose: () => void
}

export function PatActivityDrawer({ patId, patName, open, onClose }: Props) {
  const { data: entries, isLoading, error } = usePatActivity(open ? patId : null)

  if (!open) return null

  return (
    <Modal
      open
      onClose={onClose}
      unstyled
      ariaLabel="Token activity"
      className="fixed inset-0 z-50 bg-black/40"
    >
      <aside
        className="absolute right-0 top-0 h-full w-full max-w-md bg-white shadow-xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-center justify-between px-5 py-4 border-b border-border">
          <div>
            <h2 className="text-lg font-medium text-ink">Recent activity</h2>
            <p className="text-xs text-muted-foreground mt-0.5">{patName}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-muted-foreground hover:text-ink p-1 rounded"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Loading…</p>
          ) : error ? (
            <p className="text-sm text-destructive">Failed to load activity.</p>
          ) : !entries || entries.length === 0 ? (
            <p className="text-sm text-muted-foreground">No activity yet.</p>
          ) : (
            <ul className="space-y-2">
              {entries.map((e) => (
                <li
                  key={e.id}
                  className="flex items-center justify-between gap-3 rounded-md border border-border px-3 py-2"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <code className="text-sm text-ink">{e.tool}</code>
                      {e.ok ? (
                        <span className="text-xs text-green-600">ok</span>
                      ) : (
                        <span className="text-xs text-destructive">{e.errorCode ?? 'error'}</span>
                      )}
                    </div>
                    <div className="mt-0.5 text-xs text-muted-foreground">
                      {new Date(e.createdAt).toLocaleString()} · {e.durationMs} ms
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </aside>
    </Modal>
  )
}
