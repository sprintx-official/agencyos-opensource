import { taskPropertyControl } from './task-property-styles'
import { useEffect, useState, useRef } from 'react'
import { useModalPortal } from '@/shared/components/modal'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useClickOutside } from '@/shared/hooks/use-click-outside'
import { addTaskTag, listTags, createTag } from '../api'
import type { TaskInfo } from '../types'

const optionClass =
  'px-3 py-1.5 text-xs hover:bg-warm cursor-pointer transition-colors flex items-center gap-2'

export function TagPicker({
  task,
  onTagsChanged,
  open: controlledOpen,
  position,
  onOpenChange,
  property = false,
}: {
  task: TaskInfo
  onTagsChanged: () => void
  property?: boolean
  open?: boolean
  position?: { left: number; top: number } | null
  onOpenChange?: (open: boolean, trigger?: HTMLButtonElement) => void
}) {
  const createPortal = useModalPortal(() => {
    setOpen(false)
  })
  const [internalOpen, setInternalOpen] = useState(false)
  const open = controlledOpen ?? internalOpen
  const setOpen = (next: boolean) => {
    setInternalOpen(next)
    onOpenChange?.(next, ref.current?.querySelector('button') ?? undefined)
  }
  const [query, setQuery] = useState('')
  const [creating, setCreating] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const changeRef = useRef(setOpen)
  changeRef.current = setOpen
  useEffect(() => {
    if (!open) return
    const outside = (event: PointerEvent) => {
      if (
        ref.current?.contains(event.target as Node) ||
        menuRef.current?.contains(event.target as Node)
      )
        return
      changeRef.current(false)
    }
    const keyboard = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || !menuRef.current?.contains(event.target as Node)) return
      event.preventDefault()
      event.stopPropagation()
      changeRef.current(false)
      ref.current?.querySelector('button')?.focus()
    }
    document.addEventListener('pointerdown', outside, true)
    document.addEventListener('keydown', keyboard, true)
    return () => {
      document.removeEventListener('pointerdown', outside, true)
      document.removeEventListener('keydown', keyboard, true)
    }
  }, [open])
  const queryClient = useQueryClient()
  useClickOutside(ref, () => {
    if (controlledOpen === undefined) setOpen(false)
  })

  const { data: allTags = [] } = useQuery({
    queryKey: ['tags'],
    queryFn: () => listTags().then((r) => r.data.data),
    enabled: open,
  })

  const currentTagIds = new Set((task.tags ?? []).map((t) => t.tagId))
  const trimmed = query.trim()
  const available = allTags
    .filter((t) => !currentTagIds.has(t.id))
    .filter((t) => !trimmed || t.name.toLowerCase().includes(trimmed.toLowerCase()))
  const exactMatch = allTags.find((t) => t.name.toLowerCase() === trimmed.toLowerCase())
  const canCreate = trimmed.length > 0 && !exactMatch

  const handleAdd = async (tagId: string) => {
    try {
      await addTaskTag(task.id, tagId)
      onTagsChanged()
      setOpen(false)
      setQuery('')
    } catch {
      toast.error('Failed to add tag')
    }
  }

  const handleCreate = async () => {
    if (!canCreate || creating) return
    setCreating(true)
    try {
      const res = await createTag(trimmed)
      queryClient.invalidateQueries({ queryKey: ['tags'] })
      await addTaskTag(task.id, res.data.data.id)
      onTagsChanged()
      setOpen(false)
      setQuery('')
    } catch {
      toast.error('Failed to create tag')
    } finally {
      setCreating(false)
    }
  }

  const menu = (
    <div
      ref={menuRef}
      role="dialog"
      aria-label="Edit tags"
      data-tag-picker-menu
      style={position ?? undefined}
      className={`${position ? 'fixed z-[100]' : 'absolute right-0 top-full z-50 mt-1'} min-w-[180px] rounded-lg border border-border bg-white py-1 shadow-lg`}
      onClick={(event) => event.stopPropagation()}
      onPointerDown={(event) => event.stopPropagation()}
    >
      <input
        autoFocus
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            if (canCreate) handleCreate()
            else if (available.length === 1) handleAdd(available[0].id)
          }
        }}
        placeholder="Find or create..."
        className="w-full border-b border-border px-3 py-1.5 text-xs outline-none placeholder-muted"
      />
      {available.map((tag) => (
        <button
          type="button"
          key={tag.id}
          className={`${optionClass} w-full text-left`}
          onClick={() => handleAdd(tag.id)}
        >
          <span
            className="h-[7px] w-[7px] shrink-0 rounded-full"
            style={{ background: tag.color }}
          />
          {tag.name}
        </button>
      ))}
      {canCreate && (
        <button type="button" className={`${optionClass} w-full text-left`} onClick={handleCreate}>
          <span className="text-muted">+ Create</span>
          <span className="font-medium">&ldquo;{trimmed}&rdquo;</span>
        </button>
      )}
      {!canCreate && available.length === 0 && (
        <div className="px-3 py-1.5 text-xs text-muted">No tags available</div>
      )}
    </div>
  )

  return (
    <div ref={ref} className={`relative inline-flex ${property ? 'min-w-16 flex-1' : ''}`}>
      <button
        type="button"
        onPointerDown={(event) => event.stopPropagation()}
        onClick={(event) => {
          event.stopPropagation()
          setOpen(!open)
        }}
        className={
          property
            ? `${taskPropertyControl} text-left text-muted`
            : 'px-2 py-0.5 rounded-full text-[11px] text-muted border border-dashed border-border hover:border-muted hover:text-ink cursor-pointer transition-colors'
        }
      >
        + Tag
      </button>
      {open && (position ? createPortal(menu, document.body) : menu)}
    </div>
  )
}
