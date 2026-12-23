import { useQuery } from '@tanstack/react-query'
import { LoaderCircle } from 'lucide-react'
import { fetchMeeting } from '@/features/meetings/api'
import { useAuthStore } from '@/shared/lib/auth'
import {
  AgendaChecklist,
  NotesEditor,
} from '@/features/meetings/components/meeting-workspace-editors'
import { MeetingTranscriptPanel } from '@/features/meetings/components/meeting-transcript-panel'
import { canManageMeeting } from '@/features/meetings/components/meeting-permissions'

export function HuddleMeetingWorkspace({ meetingId, open }: { meetingId: string; open: boolean }) {
  const authUser = useAuthStore((state) => state.user)
  const { data: meeting, isLoading } = useQuery({
    queryKey: ['meetings', meetingId],
    queryFn: () => fetchMeeting(meetingId),
    enabled: open,
    refetchInterval: (query) =>
      query.state.data?.transcriptStatus === 'PROCESSING' ? 5000 : false,
  })

  if (!open) return null

  const canManage = meeting
    ? canManageMeeting({
        userId: authUser?.id,
        role: authUser?.role,
        createdById: meeting.createdById,
      })
    : false

  return (
    <aside
      data-huddle-workspace="true"
      className="flex w-[min(26rem,38vw)] shrink-0 flex-col border-l border-white/[0.08] bg-[#18181b] text-white"
    >
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto p-4">
        {isLoading && (
          <div className="grid h-full place-items-center text-sm text-white/45">
            <LoaderCircle className="size-5 animate-spin" />
          </div>
        )}
        {meeting && (
          <div className="flex min-h-full flex-col gap-5">
            <AgendaChecklist meeting={meeting} canManage={canManage} variant="huddle" />
            <div className="flex min-h-[22rem] flex-1 flex-col border-t border-white/[0.08] pt-5">
              <NotesEditor meeting={meeting} canManage={canManage} variant="huddle" />
            </div>
            <div className="flex min-h-[18rem] flex-col border-t border-white/[0.08] pt-5">
              <MeetingTranscriptPanel meeting={meeting} variant="huddle" />
            </div>
          </div>
        )}
      </div>
    </aside>
  )
}
