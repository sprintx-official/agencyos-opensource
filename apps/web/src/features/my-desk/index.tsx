import { useAuthStore } from '@/shared/lib/auth'
import { Calendar } from '@/features/calendar'
import { ChatViewTabs } from '@/features/projects/components/project-chat/chat-view-tabs'
import { ChatWorkspaceView } from '@/features/projects/components/project-chat/chat-workspace-view'
import { useChatView } from '@/features/projects/components/project-chat/use-chat-view'
import type { ChatView } from '@/features/projects/components/project-chat/chat-views'
import { MyDeskDeliverablesTab } from './components/my-desk-deliverables-tab'

function DeskTabBody({ view, userId }: { view: ChatView; userId: string }) {
  if (view === 'calendar') return <Calendar embedded />

  if (view === 'deliverables') return <MyDeskDeliverablesTab />

  if (view === 'tasks' || view === 'blockers') {
    return <ChatWorkspaceView view={view} dmUserId={userId} />
  }

  return null
}

export function MyDesk() {
  const userId = useAuthStore((s) => s.user?.id)
  const { views, activeView, setActiveView } = useChatView({
    enabled: true,
    isProjectMode: false,
    isDmMode: false,
    isSelfMode: true,
    paramKey: 'desk',
  })

  if (!userId) return null

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-surface flex">
      <div className="flex-1 overflow-hidden">
        <div className="flex h-full overflow-hidden rounded-xl border border-border bg-white relative">
          <div className="flex-1 flex flex-col min-w-0">
            <div className="flex items-center gap-3 px-5 pt-3 pb-1.5 bg-white">
              <h1
                className="text-lg text-ink leading-tight"
                style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
              >
                My Desk
              </h1>
              <span className="text-xs text-muted truncate">
                Your tasks, blockers, calendar and deliverables
              </span>
            </div>

            <ChatViewTabs views={views} active={activeView} onChange={setActiveView} />

            <DeskTabBody view={activeView} userId={userId} />
          </div>
        </div>
      </div>
    </div>
  )
}
