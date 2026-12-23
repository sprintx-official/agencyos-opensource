import { useTeamsConnection } from './use-teams-connection'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { extractErrorMessage } from '@/shared/lib/api'
import { authorizeTeams, disconnectTeams } from './api'

export function TeamsConnectionCard() {
  const client = useQueryClient()
  const status = useTeamsConnection()
  const connect = useMutation({
    mutationFn: authorizeTeams,
    onSuccess: ({ authorizationUrl }) => window.location.assign(authorizationUrl),
    onError: (error) =>
      toast.error(extractErrorMessage(error, 'Could not connect Microsoft Teams')),
  })
  const disconnect = useMutation({
    mutationFn: disconnectTeams,
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ['microsoft-teams'] })
      toast.success('Microsoft Teams disconnected')
    },
    onError: (error) =>
      toast.error(extractErrorMessage(error, 'Could not disconnect Microsoft Teams')),
  })
  return (
    <section
      id="microsoft-teams"
      className="rounded-xl border border-border bg-white p-5 shadow-sm"
    >
      <h2 className="font-semibold text-ink">Microsoft Teams</h2>
      <p className="mt-1 text-sm text-muted">
        Connect your work account, then choose client chats (one-to-one or group) from an account or
        project’s Teams tab. Only selected chats are imported and shared with staff who have access
        to that destination.
      </p>
      {status.isPending ? (
        <p className="mt-3 text-sm text-muted">Checking connection…</p>
      ) : status.isError ? (
        <button className="mt-3 text-sm underline" onClick={() => void status.refetch()}>
          Could not load connection. Retry
        </button>
      ) : !status.data?.configured ? (
        <p className="mt-3 text-sm text-muted">
          Microsoft Teams setup is required from your administrator.
        </p>
      ) : (
        <>
          {status.data.connected && (
            <p className="mt-3 text-sm text-ink">Connected as {status.data.displayName}</p>
          )}
          {status.data.error && (
            <p role="alert" className="mt-2 text-sm text-red-600">
              {status.data.error}
            </p>
          )}
          <div className="mt-4 flex gap-3">
            <button
              disabled={connect.isPending || disconnect.isPending}
              onClick={() => connect.mutate()}
              className="rounded-lg bg-ink px-3 py-2 text-sm text-white disabled:opacity-50"
            >
              {connect.isPending
                ? 'Opening Microsoft…'
                : status.data.connected
                  ? 'Reconnect Microsoft Teams'
                  : 'Connect Microsoft Teams'}
            </button>
            {status.data.connected && (
              <button
                disabled={disconnect.isPending || connect.isPending}
                onClick={() => disconnect.mutate()}
                className="text-sm text-muted disabled:opacity-50"
              >
                Disconnect
              </button>
            )}
          </div>
          {status.data.connected && (
            <p className="mt-3 text-xs text-muted">
              Disconnecting stops your background access. Previously shared chat copies remain
              available in AgencyOS.
            </p>
          )}
        </>
      )}
    </section>
  )
}
