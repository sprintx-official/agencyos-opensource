import { useState } from 'react'
import { Files } from '@/features/files'
import { MediaGrid } from './media-grid'
import { FilesList } from './files-list'
import { LinksList } from './links-list'

type FilesTabValue = 'project' | 'media' | 'files' | 'links'

const TABS: { value: FilesTabValue; label: string }[] = [
  { value: 'project', label: 'Project files' },
  { value: 'media', label: 'Chat media' },
  { value: 'files', label: 'Chat files' },
  { value: 'links', label: 'Chat links' },
]

export function ChatFilesTab({
  projectId,
  conversationId,
}: {
  projectId: string
  conversationId: string
}) {
  const [tab, setTab] = useState<FilesTabValue>('project')
  const scope = { conversationId }

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
      <div className="px-5 py-3 border-b border-border">
        <div className="flex items-center gap-1 p-1 rounded-lg bg-warm/50 w-fit">
          {TABS.map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => setTab(item.value)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                tab === item.value
                  ? 'bg-white text-ink shadow-sm'
                  : 'text-muted hover:text-ink hover:bg-warm/60'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto">
        {tab === 'project' ? (
          <div className="px-5 py-4">
            <Files projectId={projectId} embedded />
          </div>
        ) : (
          <div className="max-w-6xl mx-auto w-full px-2 sm:px-4">
            {tab === 'media' && (
              <MediaGrid
                scope={scope}
                columnsClassName="grid-cols-3 sm:grid-cols-4 lg:grid-cols-6"
              />
            )}
            {tab === 'files' && <FilesList scope={scope} />}
            {tab === 'links' && <LinksList scope={scope} />}
          </div>
        )}
      </div>
    </div>
  )
}
