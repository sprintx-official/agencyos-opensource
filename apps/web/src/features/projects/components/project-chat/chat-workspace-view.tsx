import { TasksWorkspace } from '@/features/tasks/components/tasks-workspace'
import { BlockersWorkspace } from '@/features/blockers/components/blockers-workspace'
import { DocsEntityTab } from '@/features/docs/components/docs-entity-tab'
import { ChatCalendarTab } from './chat-calendar-tab'
import { ChatDeliverablesTab } from './chat-deliverables-tab'
import { ChatFilesTab } from './chat-files-tab'
import type { ChatUser } from '@/shared/lib/chat-store'
import type { ChatView } from './chat-views'

interface ChatWorkspaceViewProps {
  view: Exclude<ChatView, 'chat'>
  projectId?: string
  dmUserId?: string
  dmUser?: ChatUser | null
  conversationId?: string
}

export function ChatWorkspaceView({
  view,
  projectId,
  dmUserId,
  dmUser,
  conversationId,
}: ChatWorkspaceViewProps) {
  if (view === 'calendar') {
    return <ChatCalendarTab projectId={projectId} dmUser={dmUser} />
  }

  if (view === 'deliverables') {
    if (!projectId) return null
    return <ChatDeliverablesTab projectId={projectId} />
  }

  if (view === 'files') {
    if (!projectId || !conversationId) return null
    return <ChatFilesTab projectId={projectId} conversationId={conversationId} />
  }

  if (view === 'docs') {
    if (!projectId) return null
    return (
      <div className="flex-1 min-h-0 flex flex-col overflow-hidden px-5 py-4">
        <DocsEntityTab entityType="project" entityId={projectId} />
      </div>
    )
  }

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden px-5 py-4">
      {view === 'tasks' ? (
        <TasksWorkspace embedded projectId={projectId} assignedToId={dmUserId} />
      ) : (
        <BlockersWorkspace embedded projectId={projectId} assignedToId={dmUserId} />
      )}
    </div>
  )
}
