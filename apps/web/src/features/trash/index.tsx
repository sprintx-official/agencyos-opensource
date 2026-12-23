import { useState } from 'react'
import { useTrash } from './hooks/use-trash'
import { TrashFilterTabs } from './components/trash-filter-tabs'
import { TrashTable } from './components/trash-table'

export function Trash() {
  const [activeFilter, setActiveFilter] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<{
    entityType: string
    id: string
    name: string
    x: number
    y: number
  } | null>(null)
  const { query, restoreMutation, deleteMutation } = useTrash()

  const handleDelete = (entityType: string, id: string, name: string, x: number, y: number) => {
    setConfirmDelete({ entityType, id, name, x, y })
  }

  return (
    <div className="max-w-5xl mx-auto px-6 py-8">
      <h1 className="text-lg font-semibold text-ink mb-1">Trash</h1>
      <p className="text-xs text-muted mb-6">
        Review, restore, or permanently delete removed items
      </p>

      {query.isLoading ? (
        <div className="flex justify-center py-12">
          <div className="animate-spin h-6 w-6 border-2 border-accent border-t-transparent rounded-full" />
        </div>
      ) : (
        <>
          <TrashFilterTabs
            data={query.data}
            activeFilter={activeFilter}
            onFilter={setActiveFilter}
          />
          <TrashTable
            data={query.data}
            activeFilter={activeFilter}
            onRestore={(entityType, id) => restoreMutation.mutate({ entityType, id })}
            onDelete={handleDelete}
          />
        </>
      )}

      {confirmDelete && (
        <div className="fixed inset-0 z-40" onClick={() => setConfirmDelete(null)}>
          <div
            className="fixed z-50 bg-white border border-border rounded-lg shadow-lg p-3 w-[280px]"
            style={{ left: confirmDelete.x, top: confirmDelete.y }}
            onClick={(e) => e.stopPropagation()}
          >
            <p className="text-xs font-medium text-ink mb-1">Permanently delete?</p>
            <p className="text-[10px] text-muted mb-3">
              This will delete <strong>{confirmDelete.name}</strong> and all associated data. This
              cannot be undone.
            </p>
            <div className="flex gap-2 justify-end">
              <button
                onClick={() => setConfirmDelete(null)}
                className="px-2 py-1 text-xs text-muted hover:bg-warm rounded-md transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  deleteMutation.mutate({
                    entityType: confirmDelete.entityType,
                    id: confirmDelete.id,
                  })
                  setConfirmDelete(null)
                }}
                className="px-2 py-1 text-xs bg-red-600 text-white rounded-md hover:bg-red-700 transition-colors"
              >
                Delete Forever
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
