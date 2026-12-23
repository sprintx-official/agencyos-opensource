import type { ConnectionStatus } from '@/features/projects/components/project-chat/use-conversation-socket'

const STATUS_STYLES: Record<ConnectionStatus, { dot: string; text: string; label: string }> = {
  connected: { dot: 'bg-green-500', text: 'text-muted', label: 'Connected' },
  connecting: { dot: 'bg-amber-400 animate-pulse', text: 'text-amber-600', label: 'Connecting...' },
  error: { dot: 'bg-red-500', text: 'text-red-600', label: 'Connection error' },
  disconnected: { dot: 'bg-gray-400', text: 'text-muted', label: 'Disconnected' },
}

export function ConnectionIndicator({
  status,
  compact,
}: {
  status: ConnectionStatus
  compact?: boolean
}) {
  const style = STATUS_STYLES[status] ?? STATUS_STYLES.disconnected

  if (compact) {
    return (
      <span
        className={`w-1.5 h-1.5 shrink-0 rounded-full ${style.dot}`}
        title={style.label}
        aria-label={style.label}
        role="status"
      />
    )
  }

  return (
    <div className="flex items-center gap-1.5">
      <span className={`w-1.5 h-1.5 rounded-full ${style.dot}`} />
      <span className={`text-xs ${style.text}`}>{style.label}</span>
    </div>
  )
}
