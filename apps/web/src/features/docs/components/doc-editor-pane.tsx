import type { Editor } from '@tiptap/react'
import './tiptap-styles.css'
import { Fragment } from 'react'
import type { DocInfo } from '@agencyos/types'
import type {
  DocumentCollaborator,
  DocumentCollaborationStatus,
} from '../collaboration/document-collaboration-types'
import { useDocBreadcrumbs, useDocChildren } from '../hooks/use-doc-tree'
import { DocLinkPill } from './doc-link-pill'
import { DocEditorActions } from './doc-editor-actions'
import { DocHistoryTimestamp } from './doc-history-timestamp'

import { DocEditorSurface } from './doc-editor-surface'

const TAG_COLORS = [
  { bg: '#F5F0EB', text: '#2D2D2A' },
  { bg: '#EAF0FB', text: '#1A4080' },
  { bg: '#EDFAF3', text: '#166534' },
  { bg: '#FEF9C3', text: '#854D0E' },
  { bg: '#FCE7F3', text: '#831843' },
  { bg: '#EDE9FE', text: '#4C1D95' },
]

function tagColorFor(name: string): { bg: string; text: string } {
  let hash = 0
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash)
  return TAG_COLORS[Math.abs(hash) % TAG_COLORS.length]
}

interface DocEditorPaneProps {
  selectedDocId: string | null
  selectedDocData: DocInfo | undefined
  canEdit: boolean
  localTitle: string
  sharePopover?: React.ReactNode
  saveStatus: 'saved' | 'saving' | 'unsaved'
  editor: Editor | null
  copied: boolean
  collaborationStatus: DocumentCollaborationStatus
  collaborators: DocumentCollaborator[]
  onTitleChange: (title: string) => void
  onCopy: () => void
  onPin: (docId: string, isPinned: boolean) => void
  onShareClick?: () => void
  onHistory?: (docId: string) => void
  onTagClick: () => void
  onSelectDoc: (id: string) => void
  onAddSubPage: () => void
}

export function DocEditorPane({
  selectedDocId,
  selectedDocData,
  canEdit,
  localTitle,
  saveStatus,
  editor,
  copied,
  collaborationStatus,
  collaborators,
  onTitleChange,
  onCopy,
  onPin,
  onShareClick,
  onHistory,
  onTagClick,
  onSelectDoc,
  onAddSubPage,
  sharePopover,
}: DocEditorPaneProps) {
  const { data: breadcrumbs } = useDocBreadcrumbs(selectedDocData?.parentId ? selectedDocId : null)
  const { data: childDocs } = useDocChildren(selectedDocId)
  const canAddSubPage = canEdit && !!selectedDocData && (!breadcrumbs || breadcrumbs.length < 3)

  return (
    <>
      <div className="flex-1 flex flex-col min-w-0 min-h-0">
        {!selectedDocId || !selectedDocData ? (
          <div className="flex items-center justify-center flex-1 text-muted text-sm">
            Select a doc to view
          </div>
        ) : (
          <div className="flex flex-col flex-1 min-h-0 w-full max-w-[768px] mx-auto p-5 md:p-6">
            {breadcrumbs && breadcrumbs.length > 1 && (
              <div
                className="flex items-center gap-1 text-xs mb-2 flex-wrap"
                style={{ color: '#8C8C86' }}
              >
                {breadcrumbs.slice(0, -1).map((crumb, i) => (
                  <Fragment key={crumb.id}>
                    {i > 0 && <span style={{ color: '#E8E8E4' }}>›</span>}
                    <button
                      onClick={() => onSelectDoc(crumb.id)}
                      className="hover:underline truncate max-w-[120px]"
                    >
                      {crumb.title}
                    </button>
                  </Fragment>
                ))}
                <span style={{ color: '#E8E8E4' }}>›</span>
                <span className="truncate max-w-[120px] font-medium" style={{ color: '#1A1A18' }}>
                  {breadcrumbs[breadcrumbs.length - 1].title}
                </span>
              </div>
            )}

            <div className="mb-2 flex flex-wrap items-start gap-2">
              <div className="min-w-0 flex-1 basis-full sm:basis-0">
                {canEdit ? (
                  <input
                    type="text"
                    value={localTitle}
                    onChange={(e) => onTitleChange(e.target.value)}
                    placeholder="Untitled Doc"
                    className="document-title bg-transparent border-none outline-none w-full placeholder:text-muted/40"
                  />
                ) : (
                  <h2 className="document-title">{selectedDocData.title || 'Untitled Doc'}</h2>
                )}
              </div>
              <div className="ml-auto flex shrink-0 items-center gap-1">
                <DocEditorActions
                  key={selectedDocId}
                  docId={selectedDocId}
                  isPinned={selectedDocData.isPinned}
                  canEdit={canEdit}
                  copied={copied}
                  collaborationStatus={collaborationStatus}
                  collaborators={collaborators}
                  sharePopover={sharePopover}
                  onCopy={onCopy}
                  onPin={onPin}
                  onShareClick={onShareClick}
                  onAddSubPage={canAddSubPage ? onAddSubPage : undefined}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1.5 text-xs text-muted">
              {selectedDocData.lastEditedBy && (
                <span className="inline-flex min-w-0 items-center gap-1">
                  <span className="truncate">
                    Edited by {selectedDocData.lastEditedBy.firstName}{' '}
                    {selectedDocData.lastEditedBy.lastName} ·
                  </span>
                  <DocHistoryTimestamp
                    updatedAt={selectedDocData.updatedAt}
                    onOpen={canEdit && onHistory ? () => onHistory(selectedDocId) : undefined}
                  />
                </span>
              )}
              {canEdit && (
                <span
                  className={`inline-flex items-center gap-1 ${
                    saveStatus === 'saving'
                      ? 'text-yellow-600'
                      : saveStatus === 'unsaved'
                        ? 'text-orange-500'
                        : 'text-green-600'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      saveStatus === 'saving'
                        ? 'bg-yellow-500'
                        : saveStatus === 'unsaved'
                          ? 'bg-orange-500'
                          : 'bg-green-500'
                    }`}
                  />
                  {saveStatus === 'saving'
                    ? 'Saving'
                    : saveStatus === 'unsaved'
                      ? 'Unsaved'
                      : 'Saved'}
                </span>
              )}

              {(selectedDocData.parentId ||
                selectedDocData.project ||
                selectedDocData.account ||
                canEdit) && (
                <>
                  <span style={{ color: '#E8E8E4' }}>·</span>
                  <DocLinkPill doc={selectedDocData} canEdit={canEdit} />
                </>
              )}
              {selectedDocData.deliverable && (
                <>
                  <span style={{ color: '#E8E8E4' }}>·</span>
                  <span className="truncate">
                    <span className="text-muted/70">Deliverable:</span>{' '}
                    <span style={{ color: '#2D2D2A' }}>{selectedDocData.deliverable.name}</span>
                  </span>
                </>
              )}

              {((selectedDocData.tags && selectedDocData.tags.length > 0) || canEdit) && (
                <>
                  <span style={{ color: '#E8E8E4' }}>·</span>
                  {selectedDocData.tags?.map((tag) => {
                    const colors = tag.color
                      ? { bg: `${tag.color}22`, text: tag.color }
                      : tagColorFor(tag.name)
                    return (
                      <span
                        key={tag.id}
                        className="inline-flex items-center rounded-full px-1.5 py-0 text-[10px] font-medium"
                        style={{ background: colors.bg, color: colors.text }}
                      >
                        {tag.name}
                      </span>
                    )
                  })}
                  {canEdit && (
                    <button
                      onClick={onTagClick}
                      className="inline-flex items-center gap-0.5 text-[10px] hover:text-ink transition-colors"
                      style={{ color: '#8C8C86' }}
                    >
                      + Tag
                    </button>
                  )}
                </>
              )}
            </div>

            <div className="mt-5 flex-1 min-h-0 overflow-y-auto flex flex-col">
              <DocEditorSurface key={selectedDocId} editor={editor} editable={canEdit} />

              {canAddSubPage && (
                <button
                  data-manage="docs"
                  onClick={onAddSubPage}
                  className="mt-4 flex items-center gap-2 text-xs px-3 py-2 rounded-lg transition-colors hover:bg-warm"
                  style={{ color: '#8C8C86', border: '1px dashed #E8E8E4' }}
                >
                  <span>+</span> Add sub-page
                </button>
              )}

              {childDocs && childDocs.length > 0 && (
                <div className="mt-4">
                  <p className="text-xs font-medium mb-2" style={{ color: '#8C8C86' }}>
                    Sub-pages
                  </p>
                  <div className="flex flex-col gap-1">
                    {childDocs.map((child) => (
                      <button
                        key={child.id}
                        onClick={() => onSelectDoc(child.id)}
                        className="flex items-center gap-2 text-sm px-3 py-2 rounded-lg text-left transition-colors hover:bg-warm"
                        style={{ color: '#1A1A18' }}
                      >
                        <svg
                          className="w-3.5 h-3.5 flex-shrink-0"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.7"
                          viewBox="0 0 24 24"
                        >
                          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6Z" />
                          <polyline points="14 2 14 8 20 8" />
                        </svg>
                        <span className="truncate">{child.title}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </>
  )
}
