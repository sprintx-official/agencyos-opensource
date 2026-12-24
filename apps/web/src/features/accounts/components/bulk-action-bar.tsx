import { useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useBulkAssign, useBulkDelete, useBulkStatus, useBulkTag } from '@/features/accounts/api'

interface BulkActionBarProps {
  selectedIds: Set<string>
  onClear: () => void
  bdUsers: { id: string; firstName: string; lastName: string }[]
  tags: { id: string; name: string; color: string }[]
}

const STATUSES = [
  'PROSPECT',
  'INQUIRY',
  'CONTACTED',
  'ENGAGED',
  'ACTIVE',
  'INACTIVE',
  'CHURNED',
] as const

export function BulkActionBar({ selectedIds, onClear, bdUsers, tags }: BulkActionBarProps) {
  const qc = useQueryClient()
  const ids = Array.from(selectedIds)
  const [openDropdown, setOpenDropdown] = useState<string | null>(null)
  const dropdownRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!openDropdown) return
    function handleClick(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setOpenDropdown(null)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [openDropdown])

  const statusMutation = useBulkStatus(ids, {
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['accounts'] })
      onClear()
      toast.success(`Updated ${ids.length} accounts`)
    },
    onError: () => toast.error('Bulk status update failed'),
  })

  const assignMutation = useBulkAssign(ids, {
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['accounts'] })
      onClear()
      toast.success(`Assigned ${ids.length} accounts`)
    },
    onError: () => toast.error('Bulk assign failed'),
  })

  const tagMutation = useBulkTag(ids, {
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['accounts'] })
      onClear()
      toast.success(`Tagged ${ids.length} accounts`)
    },
    onError: () => toast.error('Bulk tag failed'),
  })

  const deleteMutation = useBulkDelete(ids, {
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['accounts'] })
      onClear()
      toast.success(`Deleted ${ids.length} accounts`)
    },
    onError: () => toast.error('Bulk delete failed'),
  })

  const anyPending = [statusMutation, assignMutation, tagMutation, deleteMutation].some(
    (m) => m.isPending,
  )

  return (
    <div
      ref={dropdownRef}
      className="px-5 py-2 flex items-center gap-2 bg-blue-50 border-b border-blue-200"
    >
      <span className="text-[11px] font-semibold text-blue-700">{ids.length} selected</span>

      <div className="relative">
        <button
          data-manage="accounts"
          onClick={() => setOpenDropdown(openDropdown === 'assign' ? null : 'assign')}
          disabled={anyPending}
          className="text-[11px] px-2.5 py-1 rounded-md border border-blue-300 bg-white text-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Assign to...
        </button>
        {openDropdown === 'assign' && (
          <div className="absolute top-full left-0 mt-1 bg-white border border-border rounded-lg shadow-lg z-50 py-1 min-w-[140px]">
            {bdUsers.map((u) => (
              <button
                key={u.id}
                onClick={() => {
                  assignMutation.mutate(u.id)
                  setOpenDropdown(null)
                }}
                className="block w-full text-left px-3 py-1.5 text-[11px] hover:bg-warm"
              >
                {u.firstName} {u.lastName}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="relative">
        <button
          onClick={() => setOpenDropdown(openDropdown === 'status' ? null : 'status')}
          disabled={anyPending}
          className="text-[11px] px-2.5 py-1 rounded-md border border-blue-300 bg-white text-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Change status...
        </button>
        {openDropdown === 'status' && (
          <div className="absolute top-full left-0 mt-1 bg-white border border-border rounded-lg shadow-lg z-50 py-1 min-w-[120px]">
            {STATUSES.map((s) => (
              <button
                key={s}
                onClick={() => {
                  statusMutation.mutate(s)
                  setOpenDropdown(null)
                }}
                className="block w-full text-left px-3 py-1.5 text-[11px] hover:bg-warm"
              >
                {s.charAt(0) + s.slice(1).toLowerCase()}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="relative">
        <button
          data-manage="accounts"
          onClick={() => setOpenDropdown(openDropdown === 'tag' ? null : 'tag')}
          disabled={anyPending}
          className="text-[11px] px-2.5 py-1 rounded-md border border-blue-300 bg-white text-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Add tag...
        </button>
        {openDropdown === 'tag' && (
          <div className="absolute top-full left-0 mt-1 bg-white border border-border rounded-lg shadow-lg z-50 py-1 min-w-[120px]">
            {tags.map((t) => (
              <button
                key={t.id}
                onClick={() => {
                  tagMutation.mutate(t.id)
                  setOpenDropdown(null)
                }}
                className="block w-full text-left px-3 py-1.5 text-[11px] hover:bg-warm"
              >
                {t.name}
              </button>
            ))}
          </div>
        )}
      </div>

      <button
        data-manage="accounts"
        onClick={() => deleteMutation.mutate()}
        disabled={anyPending}
        className="text-[11px] px-2.5 py-1 rounded-md border border-red-300 bg-white text-red-600 disabled:opacity-50 disabled:cursor-not-allowed"
      >
        Delete
      </button>

      <div className="flex-1" />
      <button onClick={onClear} className="text-[11px] text-blue-600 underline">
        Clear selection
      </button>
    </div>
  )
}
