import React, { useState, useMemo, useCallback, useRef } from 'react'
import { useNavigate } from 'react-router'
import { useAuthStore } from '@/shared/lib/auth'
import { Skeleton } from '@/shared/components/ui/skeleton'
import {
  useDocsInfiniteList,
  useDoc,
  useCreateDoc,
  useUpdateDoc,
  useDeleteDoc,
} from '../hooks/use-docs'
import { useDocTags } from '../hooks/use-doc-tags'
import { DocsGridView } from './docs-grid-view'
import { DocsTableView } from './docs-table-view'
import { DocShareDialog } from './doc-share-dialog'
import { canEditDocument } from '../hooks/document-permission'
import { DocsFilterBar, type DocsFilter, type DocsFilterMenu } from './docs-filter-bar'
import { DocsImportDrawer } from './docs-import-drawer'
import { Svg } from './doc-icons'
import { DocsListToolbar, type AccessFilter, type ViewMode } from './docs-list-toolbar'

export function DocsListPage({
  projectId: lockedProjectId,
  accountId: lockedAccountId,
  deliverableId: lockedDeliverableId,
  embedded = false,
  headerExtra,
  onSelectDoc,
  onOpenHistory,
}: {
  projectId?: string | null
  accountId?: string | null
  deliverableId?: string | null
  embedded?: boolean
  headerExtra?: React.ReactNode
  onSelectDoc?: (docId: string) => void
  onOpenHistory?: (docId: string) => void
} = {}) {
  const navigate = useNavigate()
  const { user } = useAuthStore()

  const [accessFilter, setAccessFilter] = useState<AccessFilter>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [advancedFilter, setAdvancedFilter] = useState<DocsFilter>({})
  const [shareDocId, setShareDocId] = useState<string | null>(null)
  const [viewMode, setViewMode] = useState<ViewMode>('grid')
  const [importOpen, setImportOpen] = useState(false)

  const patchFilter = useCallback((patch: Partial<DocsFilter>) => {
    setAdvancedFilter((prev) => ({ ...prev, ...patch }))
  }, [])

  const clearFilter = useCallback(() => setAdvancedFilter({}), [])

  const filters = useMemo<Record<string, string | boolean | undefined>>(() => {
    const p: Record<string, string | boolean | undefined> = {}
    if (accessFilter === 'my') p.createdByMe = 'true'
    if (accessFilter === 'shared') p.sharedWithMe = 'true'
    if (searchQuery.trim()) p.search = searchQuery.trim()
    const effectiveAccountId = lockedAccountId ?? advancedFilter.accountId
    if (effectiveAccountId) p.accountId = effectiveAccountId
    const effectiveProjectId = lockedProjectId ?? advancedFilter.projectId
    if (effectiveProjectId) p.projectId = effectiveProjectId
    if (lockedDeliverableId) p.deliverableId = lockedDeliverableId
    if (advancedFilter.createdById) p.createdById = advancedFilter.createdById
    if (advancedFilter.isPinned) p.isPinned = 'true'
    if (advancedFilter.tagIds && advancedFilter.tagIds.length > 0) {
      p.tagIds = advancedFilter.tagIds.join(',')
    }
    return p
  }, [
    accessFilter,
    searchQuery,
    advancedFilter,
    lockedProjectId,
    lockedAccountId,
    lockedDeliverableId,
  ])

  const isClientUser = user?.role === 'CLIENT'

  const scrollRef = useRef<HTMLDivElement>(null)

  const {
    data: docsPages,
    isLoading,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useDocsInfiniteList(filters)
  const docs = useMemo(() => docsPages?.pages.flatMap((p) => p.data) ?? [], [docsPages])
  const totalDocs = docsPages?.pages[0]?.meta.total ?? docs.length
  const { data: tags = [] } = useDocTags({ enabled: !isClientUser })

  const handleScroll = useCallback(() => {
    const el = scrollRef.current
    if (!el || !hasNextPage || isFetchingNextPage) return
    if (el.scrollHeight - el.scrollTop - el.clientHeight < 200) {
      fetchNextPage()
    }
  }, [hasNextPage, isFetchingNextPage, fetchNextPage])

  const createDoc = useCreateDoc()
  const updateDoc = useUpdateDoc()
  const deleteDoc = useDeleteDoc()

  const handleSelectDoc = useCallback(
    (id: string) => {
      if (onSelectDoc) onSelectDoc(id)
      else navigate(`/docs/${id}`)
    },
    [navigate, onSelectDoc],
  )

  const handleHistoryDoc = useCallback(
    (id: string) => {
      if (onOpenHistory) onOpenHistory(id)
      else navigate(`/docs/${id}?history=1`)
    },
    [navigate, onOpenHistory],
  )

  const handleCreateDoc = useCallback(() => {
    createDoc.mutate(
      {
        title: 'Untitled Doc',
        content: '',
        ...(lockedProjectId ? { projectId: lockedProjectId } : {}),
        ...(lockedAccountId ? { accountId: lockedAccountId } : {}),
        ...(lockedDeliverableId ? { deliverableId: lockedDeliverableId } : {}),
      },
      {
        onSuccess: (data) => {
          const newDoc = data as { id: string }
          if (newDoc?.id) handleSelectDoc(newDoc.id)
        },
      },
    )
  }, [createDoc, handleSelectDoc, lockedProjectId, lockedAccountId, lockedDeliverableId])

  const handlePinDoc = useCallback(
    (id: string, isPinned: boolean) => {
      updateDoc.mutate({ docId: id, data: { isPinned } })
    },
    [updateDoc],
  )

  const handleShareDoc = useCallback((id: string) => {
    setShareDocId(id)
  }, [])

  const { data: shareDoc } = useDoc(shareDocId)

  const handleDeleteDoc = useCallback(
    (id: string) => {
      deleteDoc.mutate(id)
    },
    [deleteDoc],
  )

  const hiddenFilterMenus = useMemo<DocsFilterMenu[]>(() => {
    if (embedded) return ['client', 'project']
    const hidden: DocsFilterMenu[] = []
    if (lockedAccountId) hidden.push('client')
    if (lockedProjectId) hidden.push('project')
    return hidden
  }, [embedded, lockedAccountId, lockedProjectId])

  const clientFilterHidden = hiddenFilterMenus.includes('client')
  const projectFilterHidden = hiddenFilterMenus.includes('project')

  const isEmpty = !isLoading && docs.length === 0
  const hasActiveAdvanced =
    (!clientFilterHidden && !!advancedFilter.accountId) ||
    (!projectFilterHidden && !!advancedFilter.projectId) ||
    !!advancedFilter.createdById ||
    !!advancedFilter.isPinned ||
    (advancedFilter.tagIds?.length ?? 0) > 0
  const hasActiveFilter = !!searchQuery || accessFilter !== 'all' || hasActiveAdvanced

  return (
    <div
      ref={scrollRef}
      onScroll={handleScroll}
      className={`flex-1 min-h-0 flex flex-col overflow-auto ${embedded ? '' : 'p-4 sm:p-6 md:p-8'}`}
    >
      <div className="flex items-center justify-between mb-4">
        <div>
          {!embedded && <h1 className="text-xl font-semibold text-ink">Docs</h1>}
          <p className={`text-xs text-muted ${embedded ? '' : 'mt-0.5'}`}>
            {isLoading ? 'Loading…' : `${totalDocs} ${totalDocs === 1 ? 'doc' : 'docs'}`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {headerExtra}
          {!isClientUser && !embedded && (
            <button
              data-manage="docs"
              onClick={() => setImportOpen(true)}
              className="text-xs text-muted hover:text-ink transition-colors"
            >
              Import
            </button>
          )}
          <button
            data-manage="docs"
            onClick={handleCreateDoc}
            disabled={createDoc.isPending}
            className="flex items-center gap-1.5 bg-accent text-white hover:bg-ink rounded-lg px-3 py-1.5 text-sm font-medium transition-colors disabled:opacity-50"
          >
            <Svg size={14}>
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </Svg>
            {createDoc.isPending ? 'Creating…' : 'New Doc'}
          </button>
        </div>
      </div>

      <DocsListToolbar
        accessFilter={accessFilter}
        searchQuery={searchQuery}
        viewMode={viewMode}
        onAccessFilterChange={setAccessFilter}
        onSearchChange={setSearchQuery}
        onViewModeChange={setViewMode}
      />

      {!isClientUser && (
        <div className="mb-4">
          <DocsFilterBar
            filter={advancedFilter}
            setFilter={patchFilter}
            clear={clearFilter}
            tags={tags}
            hiddenMenus={hiddenFilterMenus}
          />
        </div>
      )}

      {isLoading ? (
        <div className="@container">
          <div className="grid grid-cols-1 @md:grid-cols-2 @3xl:grid-cols-3 @5xl:grid-cols-4 gap-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="rounded-xl border border-border p-4 space-y-3">
                <div className="flex items-start gap-2">
                  <Skeleton className="w-4 h-4 shrink-0 mt-1" />
                  <Skeleton className="h-4 w-3/4" />
                </div>
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-3 w-1/2" />
                <Skeleton className="h-8 w-full mt-2" />
              </div>
            ))}
          </div>
        </div>
      ) : isEmpty ? (
        <div className="flex-1 flex items-center justify-center">
          <div className="bg-white border border-border rounded-xl p-10 text-center max-w-md w-full">
            <Svg size={36} className="mx-auto text-muted mb-3 stroke-[1]">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
              <line x1="16" y1="13" x2="8" y2="13" />
              <line x1="16" y1="17" x2="8" y2="17" />
            </Svg>
            <p className="text-muted text-sm mb-4">
              {hasActiveFilter ? 'No docs match these filters' : 'No docs yet'}
            </p>
            {hasActiveFilter ? (
              <button
                onClick={clearFilter}
                className="bg-gray-100 text-ink hover:bg-gray-200 rounded-lg px-4 py-2 text-sm font-medium transition-colors"
              >
                Clear filters
              </button>
            ) : (
              <button
                data-manage="docs"
                onClick={handleCreateDoc}
                disabled={createDoc.isPending}
                className="bg-accent text-white hover:bg-ink rounded-lg px-4 py-2 text-sm font-medium transition-colors disabled:opacity-50"
              >
                {createDoc.isPending ? 'Creating…' : 'Create Doc'}
              </button>
            )}
          </div>
        </div>
      ) : viewMode === 'grid' ? (
        <DocsGridView
          docs={docs}
          currentUserId={user?.id}
          onSelectDoc={handleSelectDoc}
          onPinDoc={handlePinDoc}
          onShareDoc={isClientUser ? undefined : handleShareDoc}
          onHistoryDoc={handleHistoryDoc}
          canShowHistory={(doc) => canEditDocument(doc, user)}
          onDeleteDoc={handleDeleteDoc}
          isDeletePending={deleteDoc.isPending}
        />
      ) : (
        <DocsTableView
          docs={docs}
          currentUserId={user?.id}
          onSelectDoc={handleSelectDoc}
          onPinDoc={handlePinDoc}
          onShareDoc={isClientUser ? undefined : handleShareDoc}
          onHistoryDoc={handleHistoryDoc}
          canShowHistory={(doc) => canEditDocument(doc, user)}
          onDeleteDoc={handleDeleteDoc}
          isDeletePending={deleteDoc.isPending}
        />
      )}

      {isFetchingNextPage && <p className="text-center text-xs text-muted py-4">Loading more…</p>}

      {shareDocId && shareDoc && (
        <DocShareDialog doc={shareDoc} onClose={() => setShareDocId(null)} />
      )}

      {!isClientUser && !embedded && (
        <DocsImportDrawer
          open={importOpen}
          onClose={() => setImportOpen(false)}
          docs={docs ?? []}
          tags={tags ?? []}
          onImported={(rootId) => {
            if (rootId) navigate(`/docs/${rootId}`)
          }}
        />
      )}
    </div>
  )
}
