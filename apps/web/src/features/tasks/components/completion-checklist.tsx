import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { createChecklistItem, updateChecklistItem, deleteChecklistItem } from '../api'
import type { TaskChecklistItemInfo } from '@agencyos/types'

interface CompletionChecklistProps {
  taskId: string
  items: TaskChecklistItemInfo[]
  canEdit?: boolean
  showHeading?: boolean
}

export function CompletionChecklist({
  taskId,
  items,
  canEdit = true,
  showHeading = true,
}: CompletionChecklistProps) {
  const queryClient = useQueryClient()
  const [newTitle, setNewTitle] = useState('')
  const doneCount = items.filter((i) => i.isCompleted).length
  const total = items.length
  const pct = total > 0 ? Math.round((doneCount / total) * 100) : 0

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['task', taskId] })

  const toggleMutation = useMutation({
    mutationFn: ({ itemId, current }: { itemId: string; current: boolean }) =>
      updateChecklistItem(taskId, itemId, { isCompleted: !current }),
    onSuccess: invalidate,
  })

  const deleteMutation = useMutation({
    mutationFn: (itemId: string) => deleteChecklistItem(taskId, itemId),
    onSuccess: invalidate,
  })

  const addMutation = useMutation({
    mutationFn: (title: string) => createChecklistItem(taskId, title),
    onSuccess: () => {
      setNewTitle('')
      invalidate()
    },
  })

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && newTitle.trim()) {
      addMutation.mutate(newTitle.trim())
    }
  }

  return (
    <div>
      <div className={`flex items-center justify-end ${showHeading ? 'mb-2' : 'mb-1'}`}>
        {showHeading && (
          <span className="mr-auto text-[11px] font-medium uppercase tracking-wider text-muted">
            Completion Checklist
          </span>
        )}
        {total > 0 && (
          <span className="text-[11px] font-medium text-muted">
            {doneCount} / {total}
          </span>
        )}
      </div>

      {items.length === 0 ? (
        <div className="text-[13px] text-muted/60 text-center py-3">No checklist items yet</div>
      ) : (
        <>
          <div className="h-[3px] bg-border rounded-sm mb-3 overflow-hidden">
            <div
              className="h-full bg-tag-green-text rounded-sm transition-all"
              style={{ width: `${pct}%` }}
            />
          </div>

          <div className="space-y-0">
            {items
              .sort((a, b) => a.order - b.order)
              .map((item) => (
                <div
                  key={item.id}
                  className="group flex items-center gap-2.5 py-1.5 px-2 rounded-md hover:bg-surface transition-colors"
                >
                  <input
                    data-manage-value="tasks"
                    type="checkbox"
                    checked={item.isCompleted}
                    onChange={() =>
                      canEdit &&
                      toggleMutation.mutate({ itemId: item.id, current: item.isCompleted })
                    }
                    disabled={!canEdit}
                    className="w-[15px] h-[15px] accent-accent cursor-pointer flex-shrink-0"
                  />
                  <span
                    className={`text-[13px] cursor-pointer flex-1 ${
                      item.isCompleted ? 'line-through text-muted' : 'text-ink'
                    }`}
                    onClick={() =>
                      toggleMutation.mutate({ itemId: item.id, current: item.isCompleted })
                    }
                  >
                    {item.title}
                  </span>
                  {canEdit && (
                    <button
                      data-manage="tasks"
                      onClick={() => deleteMutation.mutate(item.id)}
                      className="opacity-0 group-hover:opacity-100 text-muted hover:text-ink cursor-pointer text-[13px] transition-opacity border-none bg-transparent"
                    >
                      ✕
                    </button>
                  )}
                </div>
              ))}
          </div>
        </>
      )}

      {canEdit && (
        <div className="flex items-center gap-2.5 py-1.5 px-2">
          <span className="text-border text-[13px]">+</span>
          <input
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Add item..."
            className="border-none outline-none text-[13px] bg-transparent flex-1 placeholder:text-border"
          />
        </div>
      )}
    </div>
  )
}
