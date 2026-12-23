import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { attachFileToTask } from '../api'
import { usePickerFilesQuery } from '../hooks/use-task-queries'
import { fileTypeIcon } from '../tasks.utils'
import { formatFileSize } from '../types'
import { Modal } from '@/shared/components/modal'

interface FilePickerModalProps {
  projectId: string | null
  accountId: string | null
  taskId: string
  onClose: () => void
}

interface FileRecord {
  id: string
  fileName: string
  fileSize: number
  fileType: string
}

export function FilePickerModal({ projectId, accountId, taskId, onClose }: FilePickerModalProps) {
  const queryClient = useQueryClient()
  const [selected, setSelected] = useState<Set<string>>(new Set())

  const { data: files = [] as FileRecord[], isLoading } = usePickerFilesQuery(projectId, accountId)

  const attachMutation = useMutation({
    mutationFn: async () => {
      for (const fileId of selected) {
        await attachFileToTask(taskId, fileId)
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['task', taskId] })
      toast.success(`${selected.size} file(s) attached`)
      onClose()
    },
    onError: () => toast.error('Failed to attach files'),
  })

  const toggle = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  return (
    <Modal open onClose={onClose}>
      <div className="bg-white border border-border rounded-2xl shadow-lg max-w-lg w-full mx-4 max-h-[60vh] flex flex-col overflow-hidden modal-panel">
        <div className="px-5 py-4 border-b border-border flex items-center justify-between">
          <h3
            className="text-lg text-ink"
            style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
          >
            Pick Files
          </h3>
          <button
            onClick={onClose}
            className="text-muted hover:text-ink transition-colors cursor-pointer border-none bg-transparent text-sm"
          >
            ✕
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {isLoading ? (
            <div className="flex justify-center py-8">
              <div className="w-5 h-5 border-2 border-border border-t-accent rounded-full animate-spin" />
            </div>
          ) : files.length === 0 ? (
            <p className="text-[13px] text-muted text-center py-8">No files found</p>
          ) : (
            <div className="space-y-0.5">
              {files.map((f) => (
                <div
                  key={f.id}
                  onClick={() => toggle(f.id)}
                  className="flex items-center gap-3 py-2 px-2 rounded-lg hover:bg-warm cursor-pointer transition-colors"
                >
                  <input
                    type="checkbox"
                    checked={selected.has(f.id)}
                    onChange={() => toggle(f.id)}
                    className="w-[15px] h-[15px] accent-accent cursor-pointer flex-shrink-0"
                  />
                  <span className="text-[15px]">{fileTypeIcon(f.fileType)}</span>
                  <span className="text-[13px] font-medium text-ink flex-1 truncate">
                    {f.fileName}
                  </span>
                  <span className="text-[11px] text-muted">{formatFileSize(f.fileSize)}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="px-5 py-3 border-t border-border flex justify-end gap-2">
          <button
            onClick={onClose}
            className="px-3 py-1.5 text-xs text-muted border border-border rounded-lg hover:bg-warm transition-colors cursor-pointer bg-transparent"
          >
            Cancel
          </button>
          <button
            onClick={() => attachMutation.mutate()}
            disabled={selected.size === 0 || attachMutation.isPending}
            className="px-3 py-1.5 text-xs bg-accent text-white rounded-lg hover:bg-accent/90 transition-colors cursor-pointer disabled:opacity-50 border-none"
          >
            {attachMutation.isPending ? 'Attaching...' : `Attach (${selected.size})`}
          </button>
        </div>
      </div>
    </Modal>
  )
}
