import { useState } from 'react'
import { useAccountMeetings } from '../hooks/use-account-workspace-data'
import { Spinner } from '@/shared/components/spinner'
import { MeetingListCard } from '@/features/meetings/components/meeting-list-card'
import { MeetingFormDialog } from '@/features/meetings/components/meeting-form-dialog'
import { canCreateManualMeeting } from '@/features/meetings/components/meeting-permissions'
import { useAuthStore } from '@/shared/lib/auth'
import { Plus } from 'lucide-react'

export function AccountMeetingsTab({ accountId }: { accountId: string }) {
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [showCreate, setShowCreate] = useState(false)
  const role = useAuthStore((state) => state.user?.role)
  const canCreate = canCreateManualMeeting({ role })

  const { data: meetings = [], isLoading } = useAccountMeetings(accountId)

  return (
    <div className="space-y-2">
      {canCreate && (
        <div className="flex justify-end pb-2">
          <button
            data-manage="accounts"
            type="button"
            onClick={() => setShowCreate(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-ink px-4 py-2 text-sm font-medium text-surface transition-colors hover:bg-accent"
          >
            <Plus className="size-4" />
            Add Meeting
          </button>
        </div>
      )}
      {isLoading ? (
        <div className="flex justify-center py-10">
          <Spinner />
        </div>
      ) : meetings.length === 0 ? (
        <div className="rounded-xl border border-border bg-white p-12 text-center">
          <p className="text-sm text-muted">No meetings for this account yet</p>
        </div>
      ) : (
        meetings.map((meeting) => (
          <MeetingListCard
            key={meeting.id}
            meeting={meeting}
            isSelected={selectedId === meeting.id}
            onSelect={() => setSelectedId(selectedId === meeting.id ? null : meeting.id)}
          />
        ))
      )}
      {canCreate && (
        <MeetingFormDialog
          key={accountId}
          open={showCreate}
          onClose={() => setShowCreate(false)}
          defaultAccountId={accountId}
        />
      )}
    </div>
  )
}
