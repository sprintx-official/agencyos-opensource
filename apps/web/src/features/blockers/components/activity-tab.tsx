import { useBlockerActivity } from '../hooks/use-blockers'
import { UserAvatar } from '@/shared/components/user-avatar'

interface ActivityTabProps {
  blockerId: string
}

const ACTION_LABELS: Record<string, string> = {
  CREATED: 'created',
  UPDATED: 'updated',
  ASSIGNED: 'assigned',
  COMPLETED: 'resolved',
  DELETED: 'deleted',
}

function relativeTime(date: string): string {
  const diff = Date.now() - new Date(date).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days === 1) return 'Yesterday'
  if (days < 30) return `${days}d ago`
  return new Date(date).toLocaleDateString()
}

export function ActivityTab({ blockerId }: ActivityTabProps) {
  const { data: entries = [], isLoading } = useBlockerActivity(blockerId)

  if (isLoading) {
    return (
      <div className="flex justify-center py-8">
        <div className="w-5 h-5 border-2 border-border border-t-accent rounded-full animate-spin" />
      </div>
    )
  }

  if (entries.length === 0) {
    return <p className="text-[13px] text-muted text-center py-8">No activity yet</p>
  }

  return (
    <div>
      {entries.map((entry, idx) => (
        <div key={entry.id}>
          <div className="flex gap-2.5 py-2 text-[13px] relative">
            <UserAvatar
              name={entry.user ? `${entry.user.firstName} ${entry.user.lastName}` : 'Unknown'}
              src={entry.user?.avatarUrl}
              size="sm"
            />
            <div className="flex-1 min-w-0">
              <p className="text-muted leading-snug">
                <strong className="text-ink font-medium">
                  {entry.user ? `${entry.user.firstName} ${entry.user.lastName}` : 'Unknown'}
                </strong>{' '}
                {entry.description ?? (ACTION_LABELS[entry.action] || entry.action.toLowerCase())}
              </p>
              <p className="text-[11px] text-border mt-px">{relativeTime(entry.createdAt)}</p>
            </div>
          </div>
          {idx < entries.length - 1 && <div className="w-px bg-border ml-[11px] h-3" />}
        </div>
      ))}
    </div>
  )
}
