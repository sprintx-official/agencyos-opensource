import { useState, useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ConfirmModal } from '@/shared/components/checklist'
import { useAuthStore } from '@/shared/lib/auth'
import { cn } from '@/shared/lib/utils'
import { searchFiles } from '@/features/file-intelligence/api'
import { ContentSearchResults } from './components/content-search-results'
import { FilesFilterBar } from './components/files-filter-bar'
import { UploadModal } from './components/upload-modal'
import { PreviewModal } from './components/preview-modal'
import { FileListView } from './components/file-list-view'
import { FileGridView } from './components/file-grid-view'
import {
  useDeleteFile,
  downloadFile,
  useFileAccountOptions,
  useFileProjectOptions,
  useFilesList,
} from './hooks/use-files'
import type { FileRecord, FileMeta } from './types'

function loadSticky<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    if (raw === null) return fallback
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

function saveSticky(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // storage unavailable
  }
}

export function Files({
  projectId: lockedProjectId,
  embedded,
}: {
  projectId?: string | null
  embedded?: boolean
}) {
  const isBuilder = useAuthStore((s) => s.user?.role === 'BUILDER')
  const isClient = useAuthStore((s) => s.user?.role === 'CLIENT')

  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list')
  const [typeFilter, setTypeFilter] = useState('')
  const [extractionFilter, setExtractionFilter] = useState(() =>
    loadSticky<string>('files:extractionFilter', ''),
  )
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [stickyContentSearch, setSearchInsideContent] = useState(() =>
    loadSticky<boolean>('files:searchInsideContent', false),
  )
  const searchInsideContent = embedded ? false : stickyContentSearch
  const [sort, setSort] = useState('recent')
  const [page, setPage] = useState(1)
  const [accountFilter, setAccountFilter] = useState('')
  const [internalProjectFilter, setInternalProjectFilter] = useState('')
  const projectFilter = lockedProjectId ?? internalProjectFilter
  const setProjectFilter = lockedProjectId != null ? () => {} : setInternalProjectFilter
  const [previewFile, setPreviewFile] = useState<FileRecord | null>(null)
  const [showUpload, setShowUpload] = useState(false)

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search)
      setPage(1)
    }, 300)
    return () => clearTimeout(timer)
  }, [search])

  useEffect(() => {
    setPage(1)
  }, [typeFilter, extractionFilter, sort, accountFilter, projectFilter])

  const { data: filesData, isLoading } = useFilesList(
    {
      typeFilter,
      extractionFilter,
      search: debouncedSearch,
      sort,
      page,
      accountFilter,
      projectFilter,
    },
    !searchInsideContent || !debouncedSearch,
  )

  const { data: searchData, isLoading: searchLoading } = useQuery({
    queryKey: ['file-intelligence-search', debouncedSearch, accountFilter, projectFilter],
    queryFn: () =>
      searchFiles({
        query: debouncedSearch,
        accountId: accountFilter || undefined,
        projectId: projectFilter || undefined,
      }),
    enabled: searchInsideContent && !!debouncedSearch,
  })

  const files: FileRecord[] = filesData?.data || []
  const meta: FileMeta = filesData?.meta || { total: 0, page: 1, limit: 50, totalPages: 1 }

  const { data: clients = [] } = useFileAccountOptions(!isBuilder && !isClient)
  const { data: projects = [] } = useFileProjectOptions()
  const deleteMutation = useDeleteFile()
  const [fileToDelete, setFileToDelete] = useState<FileRecord | null>(null)

  const startItem = meta.total === 0 ? 0 : (meta.page - 1) * meta.limit + 1
  const endItem = Math.min(meta.page * meta.limit, meta.total)
  const isContentSearch = searchInsideContent && !!debouncedSearch
  const isLoadingAny = isContentSearch ? searchLoading : isLoading

  const filterBar = (
    <FilesFilterBar
      typeFilter={typeFilter}
      setTypeFilter={setTypeFilter}
      extractionFilter={extractionFilter}
      setExtractionFilter={(v) => {
        setExtractionFilter(v)
        saveSticky('files:extractionFilter', v)
      }}
      accountFilter={accountFilter}
      setAccountFilter={setAccountFilter}
      projectFilter={projectFilter}
      setProjectFilter={setProjectFilter}
      sort={sort}
      setSort={setSort}
      search={search}
      setSearch={setSearch}
      searchInsideContent={searchInsideContent}
      setSearchInsideContent={(v) => {
        setSearchInsideContent(v)
        saveSticky('files:searchInsideContent', v)
      }}
      clients={clients}
      projects={projects}
      isBuilder={isBuilder}
      isClient={isClient}
      compact={embedded}
    />
  )

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {embedded ? (
          filterBar
        ) : (
          <h1
            className="text-2xl md:text-3xl text-ink leading-tight"
            style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
          >
            Files
          </h1>
        )}
        <div className="flex items-center gap-3">
          <div className="flex items-center border border-border rounded-lg overflow-hidden">
            <button
              onClick={() => setViewMode('list')}
              className={cn(
                'p-2 transition-colors',
                viewMode === 'list' ? 'bg-ink text-surface' : 'text-muted hover:bg-warm',
              )}
              title="List view"
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <line x1="8" y1="6" x2="21" y2="6" />
                <line x1="8" y1="12" x2="21" y2="12" />
                <line x1="8" y1="18" x2="21" y2="18" />
                <line x1="3" y1="6" x2="3.01" y2="6" />
                <line x1="3" y1="12" x2="3.01" y2="12" />
                <line x1="3" y1="18" x2="3.01" y2="18" />
              </svg>
            </button>
            <button
              onClick={() => setViewMode('grid')}
              className={cn(
                'p-2 transition-colors',
                viewMode === 'grid' ? 'bg-ink text-surface' : 'text-muted hover:bg-warm',
              )}
              title="Grid view"
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect x="3" y="3" width="7" height="7" />
                <rect x="14" y="3" width="7" height="7" />
                <rect x="3" y="14" width="7" height="7" />
                <rect x="14" y="14" width="7" height="7" />
              </svg>
            </button>
          </div>
          <button
            data-manage="files"
            onClick={() => setShowUpload(true)}
            className="flex items-center gap-2 bg-accent text-surface text-sm font-medium px-4 py-2 rounded-lg hover:bg-accent/90 transition-colors"
          >
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              viewBox="0 0 24 24"
            >
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="17 8 12 3 7 8" />
              <line x1="12" y1="3" x2="12" y2="15" />
            </svg>
            Upload
          </button>
        </div>
      </div>

      {!embedded && filterBar}

      <div className="bg-white border border-border rounded-xl overflow-x-auto">
        {isLoadingAny ? (
          <div className="flex items-center justify-center p-12">
            <svg className="animate-spin h-6 w-6 text-muted" viewBox="0 0 24 24">
              <circle
                className="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="4"
                fill="none"
              />
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
              />
            </svg>
          </div>
        ) : isContentSearch ? (
          <ContentSearchResults hits={searchData?.items ?? []} />
        ) : files.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <svg
              className="w-12 h-12 text-muted/40 mb-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              viewBox="0 0 24 24"
            >
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6Z" />
              <polyline points="14 2 14 8 20 8" />
            </svg>
            <p className="text-sm text-muted">
              {debouncedSearch || typeFilter || extractionFilter || accountFilter || projectFilter
                ? 'No files match your filters.'
                : 'No files yet. Upload your first file.'}
            </p>
            {!debouncedSearch &&
              !typeFilter &&
              !extractionFilter &&
              !accountFilter &&
              !projectFilter && (
                <button
                  data-manage="files"
                  onClick={() => setShowUpload(true)}
                  className="mt-4 px-4 py-2 text-sm bg-accent text-surface rounded-lg hover:bg-accent/90 transition-colors"
                >
                  Upload File
                </button>
              )}
          </div>
        ) : viewMode === 'list' ? (
          <FileListView
            files={files}
            onPreview={setPreviewFile}
            onDownload={downloadFile}
            onDelete={setFileToDelete}
            hideClient={isBuilder}
          />
        ) : (
          <FileGridView files={files} onPreview={setPreviewFile} />
        )}
      </div>

      {!isContentSearch && meta.total > 0 && (
        <div className="flex items-center justify-between">
          <p className="text-xs text-muted">
            Showing {startItem}-{endItem} of {meta.total}
          </p>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="px-3 py-1.5 text-sm border border-border rounded-lg hover:bg-warm transition-colors text-muted hover:text-ink disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Previous
            </button>
            <span className="text-sm text-muted">
              Page {meta.page} of {meta.totalPages}
            </span>
            <button
              onClick={() => setPage((p) => Math.min(meta.totalPages, p + 1))}
              disabled={page >= meta.totalPages}
              className="px-3 py-1.5 text-sm border border-border rounded-lg hover:bg-warm transition-colors text-muted hover:text-ink disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Next
            </button>
          </div>
        </div>
      )}

      <PreviewModal
        file={previewFile}
        onClose={() => setPreviewFile(null)}
        onDownload={downloadFile}
      />
      <ConfirmModal
        open={!!fileToDelete}
        onClose={() => setFileToDelete(null)}
        onConfirm={() => {
          if (fileToDelete) deleteMutation.mutate(fileToDelete.id)
          setFileToDelete(null)
        }}
        title="Delete file"
        message={`Delete "${fileToDelete?.fileName ?? ''}"? This cannot be undone.`}
        confirmLabel="Delete"
        danger
      />
      <UploadModal
        open={showUpload}
        onClose={() => setShowUpload(false)}
        clients={clients}
        projects={projects}
        isClient={isClient}
      />
    </div>
  )
}
