import { useState } from 'react'
import { Activity, Trash2 } from 'lucide-react'
import type { PersonalAccessTokenSummary } from '@agencyos/types'
import { ConfirmModal } from '@/shared/components/checklist'
import { useRevokePat } from '../hooks/use-pats'
import { PatActivityDrawer } from './pat-activity-drawer'

interface Props {
  tokens: PersonalAccessTokenSummary[]
}

const SYSTEM_PREFIXES = ['Ghazi ', 'Ustaad ', 'Assistant thread ']
const isSystemToken = (name: string) => SYSTEM_PREFIXES.some((prefix) => name.startsWith(prefix))

function formatDate(dateStr: string, includeTime: boolean = false): string {
  const date = new Date(dateStr)
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    ...(includeTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  })
}

export function PatList({ tokens }: Props) {
  const revoke = useRevokePat()
  const [revokeTarget, setRevokeTarget] = useState<{ id: string; name: string } | null>(null)
  const [activityFor, setActivityFor] = useState<{ id: string; name: string } | null>(null)
  const [showSystem, setShowSystem] = useState(false)

  const systemCount = tokens.filter((t) => isSystemToken(t.name)).length
  const rows = showSystem ? tokens : tokens.filter((t) => !isSystemToken(t.name))

  if (tokens.length === 0) {
    return <p className="text-sm text-muted-foreground">You haven't generated any tokens yet.</p>
  }

  return (
    <>
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">No personal tokens.</p>
      ) : (
        <div className="overflow-x-auto rounded-md border border-border">
          <table className="w-full min-w-160 text-left text-sm">
            <thead className="bg-surface text-xs text-muted">
              <tr>
                <th className="px-3 py-2 font-medium">Name</th>
                <th className="px-3 py-2 font-medium">Scopes</th>
                <th className="px-3 py-2 font-medium">Last used</th>
                <th className="px-3 py-2 font-medium">Expires</th>
                <th className="px-3 py-2" aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {rows.map((t) => (
                <tr key={t.id} className="border-t border-border text-ink">
                  <td className="px-3 py-2">
                    <div className="max-w-64 truncate font-medium">{t.name}</div>
                    <code className="text-xs text-muted-foreground">agos_pat_{t.prefix}…</code>
                  </td>
                  <td className="px-3 py-2 text-xs text-muted-foreground">{t.scopes.join(', ')}</td>
                  <td className="whitespace-nowrap px-3 py-2 text-xs text-muted-foreground">
                    {t.lastUsedAt ? formatDate(t.lastUsedAt, true) : 'never'}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 text-xs text-muted-foreground">
                    {t.expiresAt ? formatDate(t.expiresAt) : 'no expiry'}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 text-right">
                    <button
                      type="button"
                      className="text-muted-foreground hover:text-ink p-1 rounded"
                      onClick={() => setActivityFor({ id: t.id, name: t.name })}
                      aria-label={`View activity for ${t.name}`}
                    >
                      <Activity className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      className="text-muted-foreground hover:text-destructive p-1 rounded"
                      disabled={revoke.isPending}
                      onClick={() => setRevokeTarget({ id: t.id, name: t.name })}
                      aria-label={`Revoke ${t.name}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {systemCount > 0 && (
        <button
          type="button"
          onClick={() => setShowSystem((v) => !v)}
          className="mt-3 cursor-pointer text-xs text-muted underline hover:text-ink"
        >
          {showSystem ? 'Hide system tokens' : `Show ${systemCount} system tokens`}
        </button>
      )}
      <ConfirmModal
        open={!!revokeTarget}
        onClose={() => setRevokeTarget(null)}
        onConfirm={() => {
          if (revokeTarget) revoke.mutate(revokeTarget.id)
          setRevokeTarget(null)
        }}
        title="Revoke token"
        message={`Revoke "${revokeTarget?.name ?? ''}"? Any AI tools using this token will stop working immediately.`}
        confirmLabel="Revoke"
        danger
      />
      <PatActivityDrawer
        patId={activityFor?.id ?? null}
        patName={activityFor?.name ?? ''}
        open={!!activityFor}
        onClose={() => setActivityFor(null)}
      />
    </>
  )
}
