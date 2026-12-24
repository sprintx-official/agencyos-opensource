import { useState } from 'react'
import { toast } from 'sonner'
import { useAccountFiles, useFileDownloadUrl } from '@/features/accounts/api'
import { SelectMenu } from '@/shared/components/select-menu'
import { UploadModal } from '@/features/files/components/upload-modal'
import type { FileInfo } from '@agencyos/types'
import { formatFileSize } from '@/shared/lib/format'

const fileTypeIcons: Record<string, string> = {
  DOCUMENT: '📄',
  IMAGE: '🖼',
  SPREADSHEET: '📊',
  DESIGN: '🎨',
  TRANSCRIPT: '📝',
  VIDEO: '🎬',
  OTHER: '📎',
}

const sortOptions = [
  { value: 'recent', label: 'Newest' },
  { value: 'oldest', label: 'Oldest' },
  { value: 'largest', label: 'Largest' },
  { value: 'smallest', label: 'Smallest' },
  { value: 'name-asc', label: 'Name A-Z' },
]

const typeFilters: { value: string; label: string }[] = [
  { value: '', label: 'All Types' },
  { value: 'DOCUMENT', label: 'Documents' },
  { value: 'IMAGE', label: 'Images' },
  { value: 'SPREADSHEET', label: 'Spreadsheets' },
  { value: 'DESIGN', label: 'Design' },
  { value: 'VIDEO', label: 'Video' },
  { value: 'OTHER', label: 'Other' },
]

export function FilesTab({ accountId, accountName }: { accountId: string; accountName: string }) {
  const [sort, setSort] = useState('recent')
  const [typeFilter, setTypeFilter] = useState('')
  const [page, setPage] = useState(1)
  const [showUpload, setShowUpload] = useState(false)

  const params: Record<string, string | number> = { accountId, sort, page, limit: 30 }
  if (typeFilter) params.type = typeFilter
  const { data, isLoading } = useAccountFiles({ accountId, sort, type: typeFilter, page }, params)
  const downloadUrl = useFileDownloadUrl()

  const files = data?.data || []
  const meta = data?.meta

  const handleDownload = async (file: FileInfo) => {
    try {
      window.open(await downloadUrl.mutateAsync(file.id), '_blank')
    } catch {
      toast.error('Failed to download file')
    }
  }

  if (isLoading && page === 1) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="w-6 h-6 border-2 border-border border-t-ink rounded-full animate-spin" />
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 flex-wrap">
        <SelectMenu
          ariaLabel="File type"
          value={typeFilter}
          options={typeFilters}
          className="!min-w-0 !py-1.5 text-sm"
          onChange={(v) => {
            setTypeFilter(v)
            setPage(1)
          }}
        />
        <SelectMenu
          ariaLabel="Sort files"
          value={sort}
          options={sortOptions}
          className="!min-w-0 !py-1.5 text-sm"
          onChange={(v) => {
            setSort(v)
            setPage(1)
          }}
        />
        <button
          data-manage="accounts"
          onClick={() => setShowUpload(true)}
          className="ml-auto flex items-center gap-1.5 bg-accent text-surface text-sm font-medium px-4 py-1.5 rounded-lg hover:bg-accent/90 transition-colors"
        >
          <svg
            className="w-3.5 h-3.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            viewBox="0 0 24 24"
          >
            <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" />
            <polyline points="17 8 12 3 7 8" />
            <line x1="12" y1="3" x2="12" y2="15" />
          </svg>
          Upload
        </button>
      </div>

      {files.length === 0 ? (
        <div className="bg-white border border-border rounded-xl p-12 text-center">
          <p className="text-muted text-sm">No files yet</p>
        </div>
      ) : (
        <div className="bg-white border border-border rounded-xl divide-y divide-border">
          {files.map((file) => (
            <div
              key={file.id}
              className="px-5 py-3.5 flex items-center gap-4 hover:bg-warm transition-colors group"
            >
              <span className="text-lg shrink-0">
                {fileTypeIcons[file.fileType] || fileTypeIcons.OTHER}
              </span>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{file.fileName}</p>
                <div className="flex items-center gap-3 mt-0.5">
                  <span className="text-[11px] text-muted">{formatFileSize(file.fileSize)}</span>
                  <span className="text-[11px] text-muted">
                    {new Date(file.createdAt).toLocaleDateString()}
                  </span>
                  {file.uploadedBy && (
                    <span className="text-[11px] text-muted">
                      by {file.uploadedBy.firstName} {file.uploadedBy.lastName}
                    </span>
                  )}
                  {file.project && (
                    <span className="text-[11px] px-1.5 py-0.5 rounded bg-warm text-muted">
                      {file.project.name}
                    </span>
                  )}
                </div>
              </div>
              <button
                onClick={() => handleDownload(file)}
                className="opacity-0 group-hover:opacity-100 text-muted hover:text-ink transition-all shrink-0"
                title="Download"
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" />
                  <polyline points="7 10 12 15 17 10" />
                  <line x1="12" y1="15" x2="12" y2="3" />
                </svg>
              </button>
            </div>
          ))}
        </div>
      )}

      {meta && meta.totalPages > 1 && (
        <div className="flex items-center justify-between px-1">
          <p className="text-xs text-muted">
            Page {meta.page} of {meta.totalPages} ({meta.total} files)
          </p>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="px-3 py-1 text-sm border border-border rounded-lg hover:bg-warm transition-colors disabled:opacity-40"
            >
              Previous
            </button>
            <button
              onClick={() => setPage((p) => p + 1)}
              disabled={page >= meta.totalPages}
              className="px-3 py-1 text-sm border border-border rounded-lg hover:bg-warm transition-colors disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}

      <UploadModal
        open={showUpload}
        onClose={() => setShowUpload(false)}
        clients={[{ id: accountId, name: accountName }]}
        projects={[]}
        defaultClientId={accountId}
      />
    </div>
  )
}
