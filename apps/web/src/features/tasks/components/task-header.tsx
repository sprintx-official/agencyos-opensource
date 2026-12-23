import { useState, useRef, useEffect } from 'react'
import { AssigneeText } from './task-header-assignee'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import type { TaskStatus } from '@agencyos/types'
import { TASK_STATUS_TAG_COLORS, KANBAN_COLUMNS } from '@/shared/lib/constants'
import { useClickOutside } from '@/shared/hooks/use-click-outside'
import { removeTaskTag } from '../api'
import { TagPicker } from './tag-picker'
import { TaskTypeSelect } from './task-type-select'
import type { TaskInfo, UserInfo } from '../types'

interface TaskHeaderProps {
  task: TaskInfo
  users: UserInfo[]
  onTitleChange: (title: string) => void
  onFieldChange: (key: string, value: unknown) => void
  onClose: () => void
  onDelete: () => void
  saveStatus: 'saved' | 'saving' | 'unsaved'
  canEdit?: boolean
  canDelete?: boolean
  isDraft?: boolean
  isCreating?: boolean
  onCreate?: () => void
}

const PRIORITY_TEXT: Record<string, string> = {
  HIGH: 'text-tag-red-text font-medium',
  MEDIUM: 'text-tag-amber-text',
  LOW: 'text-muted',
}

const dropdownClass =
  'absolute top-full left-0 mt-1 bg-white border border-border rounded-lg shadow-lg py-1 z-50 min-w-[140px]'

const optionClass =
  'px-3 py-1.5 text-xs hover:bg-warm cursor-pointer transition-colors flex items-center gap-2'

function StatusBadge({ status, onChange }: { status: string; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useClickOutside(ref, () => setOpen(false))

  const label = KANBAN_COLUMNS.find((c) => c.id === status)?.label ?? status
  const colorCls = TASK_STATUS_TAG_COLORS[status as TaskStatus] ?? 'bg-surface text-muted'

  return (
    <div ref={ref} className="relative inline-flex">
      <button
        onClick={() => setOpen(!open)}
        className={`${colorCls} px-3 py-0.5 rounded-md text-[11px] font-semibold cursor-pointer transition-opacity hover:opacity-80`}
      >
        {label}
      </button>
      {open && (
        <div className={dropdownClass} onClick={(e) => e.stopPropagation()}>
          {KANBAN_COLUMNS.map((c) => (
            <div
              key={c.id}
              className={optionClass}
              onClick={() => {
                onChange(c.id)
                setOpen(false)
              }}
            >
              <span
                className={`px-2 py-px rounded text-[10px] font-semibold ${TASK_STATUS_TAG_COLORS[c.id as TaskStatus] ?? 'bg-surface text-muted'}`}
              >
                {c.label}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function PriorityText({ priority, onChange }: { priority: string; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useClickOutside(ref, () => setOpen(false))

  const priorities = [
    { id: 'HIGH', label: 'High' },
    { id: 'MEDIUM', label: 'Medium' },
    { id: 'LOW', label: 'Low' },
  ]
  const label = priorities.find((p) => p.id === priority)?.label ?? priority
  const colorCls = PRIORITY_TEXT[priority] ?? 'text-muted'

  return (
    <div ref={ref} className="relative inline-flex">
      <button
        onClick={() => setOpen(!open)}
        className={`${colorCls} text-xs cursor-pointer hover:opacity-70 transition-opacity bg-transparent border-none`}
      >
        {label}
      </button>
      {open && (
        <div className={dropdownClass} onClick={(e) => e.stopPropagation()}>
          {priorities.map((p) => (
            <div
              key={p.id}
              className={optionClass}
              onClick={() => {
                onChange(p.id)
                setOpen(false)
              }}
            >
              <span className={`text-xs ${PRIORITY_TEXT[p.id] ?? 'text-muted'}`}>{p.label}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function DueDateText({ task }: { task: TaskInfo }) {
  if (!task.dueDate) return <span className="text-xs text-muted">No due date</span>
  const isOverdue = task.status !== 'DONE' && new Date(task.dueDate) < new Date()
  const fmt = new Date(task.dueDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  const cls = isOverdue ? 'text-tag-red-text font-medium' : 'text-ink'
  return (
    <span className={`text-xs ${cls}`}>
      Due {fmt}
      {isOverdue && <span className="ml-1">— overdue</span>}
    </span>
  )
}

function MoreMenu({ onDelete }: { onDelete: () => void }) {
  const [open, setOpen] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useClickOutside(ref, () => {
    setOpen(false)
    setConfirming(false)
  })

  return (
    <div ref={ref} className="relative inline-flex">
      <button
        onClick={() => setOpen(!open)}
        className="w-[30px] h-[30px] flex items-center justify-center rounded-lg text-muted hover:bg-warm hover:text-ink transition-all cursor-pointer text-lg tracking-widest"
        aria-label="More actions"
      >
        ···
      </button>
      {open && !confirming && (
        <div className="absolute top-full right-0 mt-1 bg-white border border-border rounded-lg shadow-lg py-1 z-50 min-w-[140px]">
          <div
            className="text-destructive text-xs px-3 py-1.5 hover:bg-warm cursor-pointer transition-colors"
            onClick={() => {
              setOpen(false)
              setConfirming(true)
            }}
          >
            Delete task
          </div>
        </div>
      )}
      {confirming && (
        <div className="absolute top-full right-0 mt-1 bg-white border border-border rounded-lg shadow-lg py-1.5 z-50 min-w-[160px] px-3">
          <p className="text-[11px] text-red-600 font-medium mb-1.5">Delete this task?</p>
          <div className="flex gap-1.5">
            <button
              onClick={() => {
                setConfirming(false)
                onDelete()
              }}
              className="flex-1 bg-red-500 text-white rounded px-2 py-1 text-[11px] font-medium hover:bg-red-600"
            >
              Delete
            </button>
            <button
              onClick={() => setConfirming(false)}
              className="flex-1 bg-gray-100 text-ink rounded px-2 py-1 text-[11px] font-medium hover:bg-gray-200"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

const SEP = <span className="text-muted mx-1.5">·</span>

export function TaskHeader({
  task,
  users,
  onTitleChange,
  onFieldChange,
  onClose,
  onDelete,
  saveStatus,
  canEdit = true,
  canDelete = true,
  isDraft = false,
  isCreating = false,
  onCreate,
}: TaskHeaderProps) {
  const queryClient = useQueryClient()
  const titleRef = useRef<HTMLInputElement>(null)
  const taskIdShort = isDraft ? 'TSK-NEW' : `TSK-${task.id.slice(-4).toUpperCase()}`

  const untitledOnMountRef = useRef(task.title === 'Untitled Task')

  useEffect(() => {
    if (untitledOnMountRef.current && titleRef.current) {
      titleRef.current.focus()
      titleRef.current.select()
    }
  }, [])

  const handleRemoveTag = async (tagId: string) => {
    try {
      await removeTaskTag(task.id, tagId)
      queryClient.invalidateQueries({ queryKey: ['task', task.id] })
      queryClient.invalidateQueries({ queryKey: ['tasks'] })
    } catch {
      toast.error('Failed to remove tag')
    }
  }

  const handleTagsChanged = () => {
    queryClient.invalidateQueries({ queryKey: ['task', task.id] })
    queryClient.invalidateQueries({ queryKey: ['tasks'] })
  }

  const scopeText = [task.project?.name, task.account?.name].filter(Boolean).join(' / ')

  return (
    <div className="px-7 pt-5 shrink-0">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2.5">
          <StatusBadge
            status={task.status}
            onChange={(v) => canEdit && onFieldChange('status', v)}
          />
          <span className="text-xs text-muted font-medium">{taskIdShort}</span>
          {task.isRecurring && (
            <span className="text-[11px] text-muted bg-surface border border-border px-2 py-px rounded-full">
              Recurring
            </span>
          )}
          {!isDraft && SEP}
          {!isDraft && saveStatus === 'saved' && (
            <span className="text-[11px] text-tag-green-text">Saved</span>
          )}
          {!isDraft && saveStatus === 'saving' && (
            <span className="text-[11px] text-tag-amber-text">Saving...</span>
          )}
          {!isDraft && saveStatus === 'unsaved' && (
            <span className="text-[11px] text-tag-amber-text">Unsaved changes</span>
          )}
          {isDraft && <span className="text-[11px] text-muted">Draft — not saved yet</span>}
        </div>
        <div className="flex items-center gap-1">
          {isDraft && onCreate && (
            <button
              onClick={onCreate}
              disabled={isCreating || !task.title.trim()}
              className="bg-accent text-white hover:bg-accent/90 rounded-lg px-3 py-1.5 text-xs font-medium disabled:opacity-50 mr-1"
            >
              {isCreating ? 'Creating...' : 'Create Task'}
            </button>
          )}
          {canDelete !== false && <MoreMenu onDelete={onDelete} />}
          <button
            onClick={onClose}
            className="w-[30px] h-[30px] flex items-center justify-center rounded-lg text-muted hover:bg-warm hover:text-ink transition-all cursor-pointer text-base"
            aria-label="Close"
          >
            &times;
          </button>
        </div>
      </div>

      <input
        ref={titleRef}
        className="font-serif text-[28px] font-normal text-ink border-none outline-none w-full bg-transparent leading-tight mb-3"
        value={task.title}
        onChange={(e) => onTitleChange(e.target.value)}
        placeholder="Task title..."
        readOnly={!canEdit}
      />

      <div className="flex items-center flex-wrap pb-2">
        <div className="flex items-center min-w-0">
          <AssigneeText
            task={task}
            users={users}
            onChange={(v) => canEdit && onFieldChange('assignedToId', v)}
          />
          {SEP}
          <PriorityText
            priority={task.priority}
            onChange={(v) => canEdit && onFieldChange('priority', v)}
          />
          {SEP}
          <TaskTypeSelect
            type={task.type}
            isDraft={isDraft}
            onChange={(value) => canEdit && onFieldChange('type', value)}
          />
          {SEP}
          <DueDateText task={task} />
          {scopeText && (
            <>
              {SEP}
              <span className="text-xs text-ink truncate min-w-0" title={scopeText}>
                {scopeText}
              </span>
            </>
          )}
        </div>

        {!isDraft && (
          <div className="flex items-center gap-1.5 ml-auto">
            {(task.tags ?? []).map((tt) => (
              <span
                key={tt.tagId}
                className="px-2.5 py-0.5 rounded-full text-[11px] font-medium inline-flex items-center gap-1 group"
                style={{
                  background: `${tt.tag.color}20`,
                  color: tt.tag.color,
                }}
              >
                {tt.tag.name}
                {canEdit && (
                  <button
                    onClick={() => handleRemoveTag(tt.tagId)}
                    className="opacity-0 group-hover:opacity-100 transition-opacity text-[10px] ml-0.5 cursor-pointer"
                    style={{ color: tt.tag.color }}
                  >
                    &times;
                  </button>
                )}
              </span>
            ))}
            {canEdit && <TagPicker task={task} onTagsChanged={handleTagsChanged} />}
          </div>
        )}
      </div>
    </div>
  )
}
