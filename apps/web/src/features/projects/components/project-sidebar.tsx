import { Link } from 'react-router'
import { platformStyle } from '@/shared/lib/constants'
import { relativeTimestamp } from '@/shared/lib/utils'
import { useEntityActivity } from '../api/deliverables'
import { useProjectConversations, useProjectFiles } from '../api/project-sidebar'

export function ProjectSidebar({ projectId }: { projectId: string }) {
  const { data: activityData } = useEntityActivity('PROJECT', projectId, 20)
  const { data: filesData } = useProjectFiles(projectId, 5)
  const { data: conversations = [] } = useProjectConversations(projectId, 5)

  const activityEntries = activityData?.data || []

  return (
    <div className="space-y-6">
      <div className="bg-white border border-border rounded-xl">
        <div className="px-5 py-4 border-b border-border">
          <h3 className="text-xl" style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}>
            Conversations
          </h3>
        </div>
        {conversations.length === 0 ? (
          <div className="px-5 py-8 text-center">
            <p className="text-muted text-sm">No conversations yet</p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {conversations.slice(0, 5).map((conv) => {
              const ps = platformStyle[conv.platform as keyof typeof platformStyle]
              return (
                <Link
                  key={conv.id}
                  to={`/conversations/${conv.id}`}
                  className="px-5 py-3 flex items-center justify-between hover:bg-warm transition-colors no-underline text-ink"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {ps && (
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded font-medium shrink-0 ${ps.bg} ${ps.text}`}
                      >
                        {ps.label}
                      </span>
                    )}
                    <span className="text-sm text-muted truncate">
                      {conv.lastMessage?.content
                        ? conv.lastMessage.content.replace(/\n/g, ' ')
                        : 'No messages'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 ml-2">
                    {conv.unreadCount && conv.unreadCount > 0 ? (
                      <span className="text-[10px] bg-red-500 text-white rounded-full px-1.5 min-w-[18px] text-center font-medium leading-4">
                        {conv.unreadCount > 9 ? '9+' : conv.unreadCount}
                      </span>
                    ) : null}
                    {conv.lastMessage && (
                      <span className="text-[11px] text-muted">
                        {relativeTimestamp(conv.lastMessage.sentAt)}
                      </span>
                    )}
                  </div>
                </Link>
              )
            })}
          </div>
        )}
      </div>

      <div className="bg-white border border-border rounded-xl">
        <div className="px-5 py-4 border-b border-border">
          <h3 className="text-xl" style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}>
            Activity
          </h3>
        </div>
        {activityEntries.length === 0 ? (
          <div className="px-5 py-8 text-center">
            <p className="text-muted text-sm">No activity yet</p>
          </div>
        ) : (
          <div className="px-5 py-3 space-y-0">
            {activityEntries.map((entry, i) => (
              <div key={entry.id} className="flex gap-3">
                <div className="flex flex-col items-center">
                  <div className="w-2 h-2 rounded-full bg-border mt-2 shrink-0" />
                  {i < activityEntries.length - 1 && <div className="w-px flex-1 bg-border" />}
                </div>
                <div className="pb-4 min-w-0">
                  <p className="text-sm">{entry.description}</p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-[10px] text-muted">
                      {entry.user.firstName} {entry.user.lastName}
                    </span>
                    <span className="text-[10px] text-muted">
                      {relativeTimestamp(entry.createdAt)}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="bg-white border border-border rounded-xl">
        <div className="px-5 py-4 border-b border-border">
          <h3 className="text-xl" style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}>
            Files
          </h3>
        </div>
        {!filesData?.data || filesData.data.length === 0 ? (
          <div className="px-5 py-8 text-center">
            <p className="text-muted text-sm">No files yet</p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {filesData.data.map((file) => (
              <div key={file.id} className="px-5 py-3 flex items-center gap-3">
                <span className="text-sm font-medium truncate flex-1">{file.fileName}</span>
                <span className="text-[11px] text-muted shrink-0">
                  {new Date(file.createdAt).toLocaleDateString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
