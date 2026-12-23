import { useState, useEffect, useRef } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { useAuthStore } from '@/shared/lib/auth'
import { useDocEditor } from '../hooks/use-doc-editor'
import { DocsTreeSidebar } from './docs-tree-sidebar'
import { DocEditorPane } from './doc-editor-pane'
import { DocShareDialog } from './doc-share-dialog'
import { DocTagManager } from './doc-tag-manager'
import { DocVersionHistory } from './doc-version-history'

interface DocsEditorViewProps {
  docId: string
  embedded?: boolean
  openHistoryOnMount?: boolean
  onSelectDoc?: (docId: string) => void
  onBack?: () => void
}

export function DocsEditorView({
  docId,
  embedded = false,
  openHistoryOnMount = false,
  onSelectDoc,
  onBack,
}: DocsEditorViewProps) {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { user } = useAuthStore()

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)

  const {
    selectedDocId,
    localTitle,
    setLocalTitle,
    saveStatus,
    editor,
    copied,
    showSharePopover,
    setShowSharePopover,
    showTagManager,
    setShowTagManager,
    historyDocId,
    setHistoryDocId,
    canEdit,
    selectedDocData,
    tags,
    createDoc,
    deleteDoc,
    handleSelectDoc: baseHandleSelectDoc,
    handleAddSubPage,
    handleDeleteDoc,
    handlePin,
    handleShareDoc,
    handleOpenHistory,
    handleCopy,
    collaboration,
  } = useDocEditor({ initialDocId: docId })

  const historyRequestedRef = useRef(false)

  useEffect(() => {
    if (embedded) return
    if (searchParams.get('share') === '1' && selectedDocData) {
      setShowSharePopover(true)
      const next = new URLSearchParams(searchParams)
      next.delete('share')
      setSearchParams(next, { replace: true })
    }
  }, [embedded, searchParams, selectedDocData, setShowSharePopover, setSearchParams])

  useEffect(() => {
    if (embedded) return
    if (searchParams.get('history') !== '1' || !selectedDocData || !canEdit) return
    handleOpenHistory(selectedDocData.id)
    const next = new URLSearchParams(searchParams)
    next.delete('history')
    setSearchParams(next, { replace: true })
  }, [canEdit, embedded, handleOpenHistory, searchParams, selectedDocData, setSearchParams])

  useEffect(() => {
    if (!openHistoryOnMount || historyRequestedRef.current) return
    if (!selectedDocData || !canEdit) return
    historyRequestedRef.current = true
    handleOpenHistory(selectedDocData.id)
  }, [canEdit, handleOpenHistory, openHistoryOnMount, selectedDocData])

  function handleSelectDoc(id: string) {
    baseHandleSelectDoc(id)
    if (onSelectDoc) onSelectDoc(id)
    else navigate(`/docs/${id}`, { replace: true })
  }

  function handleBackToList() {
    if (onBack) onBack()
    else navigate('/docs')
  }

  function handlePinDoc(id: string, isPinned: boolean) {
    handlePin(id, isPinned)
  }

  return (
    <div className={`flex-1 min-h-0 flex flex-col ${embedded ? '' : 'p-4 sm:p-6 md:p-8'}`}>
      <div className="mb-2">
        <button
          onClick={handleBackToList}
          className="flex items-center gap-1 text-xs text-muted hover:text-ink transition-colors"
        >
          <svg
            width="12"
            height="12"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <polyline points="15 18 9 12 15 6" />
          </svg>
          All docs
        </button>
      </div>
      <div className="relative flex-1 min-h-0 flex flex-col md:flex-row gap-0 bg-white border border-border rounded-xl overflow-hidden">
        <DocsTreeSidebar
          selectedDocId={selectedDocId}
          selectedDocData={selectedDocData}
          collapsed={sidebarCollapsed}
          isCreatePending={createDoc.isPending}
          isDeletePending={deleteDoc.isPending}
          currentUserId={user?.id}
          onToggleCollapse={() => setSidebarCollapsed((p) => !p)}
          onSelectDoc={handleSelectDoc}
          onAddSubPageUnder={(parentId) => handleAddSubPage(parentId)}
          onDeleteDoc={handleDeleteDoc}
          onPinDoc={handlePinDoc}
          onShareDoc={user?.role === 'CLIENT' ? undefined : handleShareDoc}
          onHistoryDoc={canEdit ? handleOpenHistory : undefined}
        />

        <DocEditorPane
          selectedDocId={selectedDocId}
          selectedDocData={selectedDocData}
          canEdit={canEdit}
          localTitle={localTitle}
          saveStatus={saveStatus}
          editor={editor}
          copied={copied}
          collaborationStatus={collaboration.status}
          collaborators={collaboration.collaborators}
          onTitleChange={setLocalTitle}
          onCopy={handleCopy}
          onPin={handlePinDoc}
          onShareClick={user?.role === 'CLIENT' ? undefined : () => setShowSharePopover(true)}
          onHistory={canEdit ? handleOpenHistory : undefined}
          onTagClick={() => setShowTagManager(true)}
          onSelectDoc={handleSelectDoc}
          onAddSubPage={() => handleAddSubPage()}
          sharePopover={
            showSharePopover && selectedDocData ? (
              <DocShareDialog doc={selectedDocData} onClose={() => setShowSharePopover(false)} />
            ) : undefined
          }
        />

        {showTagManager && selectedDocData && (
          <DocTagManager
            doc={selectedDocData}
            allTags={tags}
            open={showTagManager}
            onClose={() => setShowTagManager(false)}
          />
        )}
      </div>
      {historyDocId && (
        <DocVersionHistory
          docId={historyDocId}
          title={selectedDocData?.id === historyDocId ? localTitle || 'Untitled Doc' : 'Document'}
          onClose={() => setHistoryDocId(null)}
          onRestored={() => {}}
        />
      )}
    </div>
  )
}
