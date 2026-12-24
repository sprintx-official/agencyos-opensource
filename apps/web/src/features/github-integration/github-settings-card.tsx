import { useState } from 'react'
import { CheckCircle2, GitBranch, TriangleAlert } from 'lucide-react'
import { connectionPresentation } from './github-connection-state'
import { useGitHubConnection } from './use-github-connection'

export function GitHubSettingsCard() {
  const { data, isLoading, connect, disconnect } = useGitHubConnection()
  const [confirmDisconnect, setConfirmDisconnect] = useState(false)
  if (!isLoading && data?.enabled === false) return null

  const connection = data?.connection ?? null
  const presentation = connectionPresentation(connection, null)

  return (
    <section className="rounded-xl border border-border bg-white p-5 shadow-sm">
      <div className="flex items-start gap-3">
        <div className="rounded-lg bg-warm p-2 text-ink">
          <GitBranch className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-semibold text-ink">GitHub</h2>
            <span
              className={`inline-flex items-center gap-1 text-xs font-medium ${
                presentation.tone === 'success' ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              {presentation.tone === 'success' ? (
                <CheckCircle2 className="h-3.5 w-3.5" />
              ) : (
                <TriangleAlert className="h-3.5 w-3.5" />
              )}
              {presentation.label}
            </span>
          </div>
          <p className="mt-1 text-sm text-muted">
            Connect GitHub to add repositories to projects. Ghazi processes mapped private source
            temporarily only when a project member asks a code question.
          </p>
        </div>
      </div>

      {isLoading ? (
        <div className="mt-5 h-20 animate-pulse rounded-lg bg-warm" />
      ) : (
        <div className="mt-5 rounded-lg border border-border p-4">
          {connection && (
            <div className="flex items-center gap-3">
              {connection.avatarUrl ? (
                <img
                  src={connection.avatarUrl}
                  alt=""
                  className="h-9 w-9 rounded-full border border-border"
                />
              ) : (
                <GitBranch className="h-9 w-9 rounded-full bg-warm p-2" />
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-ink">@{connection.login}</p>
                <p className="text-xs text-muted">
                  Last verified{' '}
                  {connection.lastVerifiedAt
                    ? new Date(connection.lastVerifiedAt).toLocaleString()
                    : 'not yet'}
                </p>
              </div>
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center gap-2">
            {presentation.action !== 'none' && (
              <button
                data-manage="projects"
                type="button"
                disabled={connect.isPending}
                onClick={() => connect.mutate()}
                className="rounded-lg bg-ink px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
              >
                {connect.isPending
                  ? 'Opening GitHub…'
                  : presentation.action === 'reconnect'
                    ? 'Reconnect GitHub'
                    : 'Connect GitHub'}
              </button>
            )}
            {connection &&
              (confirmDisconnect ? (
                <>
                  <button
                    type="button"
                    disabled={disconnect.isPending}
                    onClick={() => disconnect.mutate()}
                    className="rounded-lg bg-red-600 px-3 py-2 text-sm font-medium text-white"
                  >
                    Confirm disconnect
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDisconnect(false)}
                    className="rounded-lg border border-border px-3 py-2 text-sm"
                  >
                    Cancel
                  </button>
                </>
              ) : (
                <button
                  data-manage="projects"
                  type="button"
                  onClick={() => setConfirmDisconnect(true)}
                  className="rounded-lg border border-border px-3 py-2 text-sm text-muted"
                >
                  Disconnect
                </button>
              ))}
          </div>
          {connection && (
            <p className="mt-3 text-xs text-muted">
              Disconnecting your identity does not remove project mappings while the GitHub App
              installation remains active.
            </p>
          )}
        </div>
      )}
    </section>
  )
}
