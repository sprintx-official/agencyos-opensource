import { DateInput } from '@/shared/components/date-time-picker/date-input'
import { useRef, useState } from 'react'
import {
  Bug,
  CalendarDays,
  Check,
  ChevronDown,
  Download,
  Flag,
  Link2,
  SquareCheckBig,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import type { TaskPriority, TaskStatus } from '@agencyos/types'
import { KANBAN_COLUMNS, TASK_STATUS_TAG_COLORS } from '@/shared/lib/constants'
import { cn } from '@/shared/lib/utils'
import { useClickOutside } from '@/shared/hooks/use-click-outside'
import { AssigneeText } from './task-header-assignee'
import { TaskTimeChip } from './task-time-chip'
import { TaskDetailMoreMenu } from './task-detail-more-menu'
import { exportBugReport } from '../bug-report/export-bug-report'
import { TaskScopeSelectors } from './task-scope-selectors'
import { TaskTypeSelect } from './task-type-select'
import { TaskTitleEditor } from './task-title-editor'
import type { TaskInfo, UserInfo } from '../types'
import { TaskCollaborationPresence } from '../collaboration/task-collaboration-presence'
import type {
  TaskCollaborator,
  TaskCollaborationStatus,
} from '../collaboration/task-collaboration-types'
import type { TaskTitleConflictState } from '../collaboration/use-task-title-conflict'

interface TaskDetailHeaderProps {
  task: TaskInfo
  users: UserInfo[]
  onTitleChange: (title: string) => void
  onFieldChange: (key: string, value: unknown) => void
  onClose: () => void
  onDelete: () => void
  saveStatus: 'saved' | 'saving' | 'unsaved'
  canEdit?: boolean
  canDelete?: boolean
  projects?: Array<{ id: string; name: string }>
  accounts?: Array<{ id: string; name: string }>
  deliverables?: Array<{ id: string; name: string }>
  titleConflict?: TaskTitleConflictState
  titleCollaborator?: TaskCollaborator
  collaborationStatus?: TaskCollaborationStatus
  collaborators?: TaskCollaborator[]
  onDescriptionHistory?: () => void
}

const PRIORITIES: Array<{ id: TaskPriority; label: string }> = [
  { id: 'HIGH', label: 'High' },
  { id: 'MEDIUM', label: 'Medium' },
  { id: 'LOW', label: 'Low' },
]

const PRIORITY_CLASSES: Record<TaskPriority, string> = {
  HIGH: 'text-tag-red-text',
  MEDIUM: 'text-tag-amber-text',
  LOW: 'text-muted',
}

const chipClass =
  'inline-flex h-7 items-center gap-1.5 rounded-lg border border-border bg-white px-2.5 text-xs text-ink transition-colors hover:bg-warm'

function StatusMenu({
  status,
  onChange,
  disabled,
}: {
  status: TaskStatus
  onChange: (status: TaskStatus) => void
  disabled: boolean
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useClickOutside(ref, () => setOpen(false))
  const current = KANBAN_COLUMNS.find((column) => column.id === status)

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => !disabled && setOpen((value) => !value)}
        className={`inline-flex h-7 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium ${
          disabled ? 'cursor-default' : 'cursor-pointer'
        } ${TASK_STATUS_TAG_COLORS[status]}`}
      >
        <span className="size-1.5 rounded-full bg-current" />
        {current?.label ?? status}
        <ChevronDown className="size-3.5 opacity-55" />
      </button>
      {open ? (
        <div
          role="menu"
          aria-label="Task status"
          className="absolute left-0 top-full z-50 mt-1.5 min-w-44 rounded-xl border border-border bg-white p-1.5 shadow-xl"
        >
          <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">
            Move to
          </p>
          {KANBAN_COLUMNS.map((column) => (
            <button
              key={column.id}
              type="button"
              role="menuitem"
              onClick={() => {
                onChange(column.id)
                setOpen(false)
              }}
              className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-ink transition-colors hover:bg-warm"
            >
              <span className={`rounded-md px-2 py-0.5 ${TASK_STATUS_TAG_COLORS[column.id]}`}>
                {column.label}
              </span>
              {column.id === status ? <Check className="ml-auto size-3.5" /> : null}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}

function PriorityMenu({
  priority,
  onChange,
  disabled,
}: {
  priority: TaskPriority
  onChange: (priority: TaskPriority) => void
  disabled: boolean
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useClickOutside(ref, () => setOpen(false))
  const label = PRIORITIES.find((item) => item.id === priority)?.label ?? priority

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => !disabled && setOpen((value) => !value)}
        className={cn(
          chipClass,
          disabled ? 'cursor-default' : 'cursor-pointer',
          PRIORITY_CLASSES[priority],
        )}
      >
        <Flag className="size-3.5" />
        {label}
        <ChevronDown className="size-3.5 opacity-55" />
      </button>
      {open ? (
        <div
          role="menu"
          aria-label="Task priority"
          className="absolute left-0 top-full z-50 mt-1 min-w-[140px] rounded-lg border border-border bg-white py-1 shadow-lg"
        >
          {PRIORITIES.map((item) => (
            <button
              key={item.id}
              type="button"
              role="menuitem"
              onClick={() => {
                onChange(item.id)
                setOpen(false)
              }}
              className={`flex w-full cursor-pointer items-center gap-2 px-3 py-1.5 text-left text-xs transition-colors hover:bg-warm ${PRIORITY_CLASSES[item.id]}`}
            >
              <Flag className="size-3.5" />
              {item.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}

function formatDueDate(value: string | null) {
  if (!value) return 'Add due date'
  return `Due ${new Date(value).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`
}

export function TaskDetailTopBar({
  task,
  onFieldChange,
  onClose,
  onDelete,
  saveStatus,
  canEdit = true,
  canDelete = true,
  projects = [],
  accounts = [],
  deliverables = [],
  collaborationStatus = 'disabled',
  collaborators = [],
  onDescriptionHistory,
}: TaskDetailHeaderProps) {
  const taskId = `TSK-${task.id.slice(-4).toUpperCase()}`
  const saveLabel =
    saveStatus === 'saved' ? 'Saved' : saveStatus === 'saving' ? 'Saving…' : 'Unsaved changes'

  const copyLink = async () => {
    await navigator.clipboard?.writeText(window.location.href)
    toast.success('Task link copied')
  }

  return (
    <div
      data-testid="task-detail-topbar"
      className="flex min-h-12 shrink-0 items-center gap-3 border-b border-border bg-white px-4 sm:px-5"
    >
      <TaskScopeSelectors
        task={task}
        projects={projects}
        accounts={accounts}
        deliverables={deliverables}
        canEdit={canEdit}
        onFieldChange={onFieldChange}
      />
      <StatusMenu
        status={task.status}
        onChange={(status) => onFieldChange('status', status)}
        disabled={!canEdit}
      />
      <button
        type="button"
        onClick={() => navigator.clipboard?.writeText(taskId)}
        className="hidden cursor-pointer rounded-md px-1.5 py-1 font-mono text-[11px] text-muted transition-colors hover:bg-warm hover:text-ink sm:inline-flex"
      >
        {taskId}
      </button>
      <span
        className={`hidden items-center gap-1.5 text-[11px] sm:inline-flex ${
          saveStatus === 'saved' ? 'text-tag-green-text' : 'text-tag-amber-text'
        }`}
      >
        <span className="size-1.5 rounded-full bg-current" />
        {saveLabel}
      </span>
      <div className="ml-auto flex items-center gap-1">
        <TaskCollaborationPresence status={collaborationStatus} collaborators={collaborators} />
        <TaskTimeChip task={task} />
        {task.type === 'BUG' ? (
          <button
            type="button"
            aria-label="Export client PDF"
            title="Export client PDF"
            onClick={() => exportBugReport(task)}
            className="grid size-8 cursor-pointer place-items-center rounded-lg text-muted transition-colors hover:bg-warm hover:text-ink"
          >
            <Download className="size-4" />
          </button>
        ) : null}
        <TaskDetailMoreMenu
          onExportBugReport={task.type === 'BUG' ? () => exportBugReport(task) : undefined}
          onCopy={() => void copyLink()}
          onDelete={onDelete}
          canDelete={canDelete}
          canEdit={canEdit}
          onDescriptionHistory={onDescriptionHistory}
        />
        <button
          type="button"
          aria-label="Close task"
          onClick={onClose}
          className="grid size-8 cursor-pointer place-items-center rounded-lg text-muted transition-colors hover:bg-warm hover:text-ink"
        >
          <X className="size-4" />
        </button>
      </div>
    </div>
  )
}

export function TaskDetailSummary({
  task,
  users,
  onTitleChange,
  onFieldChange,
  canEdit = true,
  titleConflict,
  titleCollaborator,
}: TaskDetailHeaderProps) {
  const dueDateInputRef = useRef<HTMLInputElement>(null)

  return (
    <header data-testid="task-detail-summary" className="shrink-0 bg-white">
      <div className="px-5 pb-4 pt-3 sm:px-7 sm:pb-5 sm:pt-4 lg:px-8 lg:pb-4 lg:pt-5">
        <TaskTitleEditor
          title={task.title}
          onTitleChange={onTitleChange}
          canEdit={canEdit}
          conflict={titleConflict}
          collaborator={titleCollaborator}
        />
        <div
          data-testid="task-summary-metadata"
          className="mt-3 flex flex-wrap items-center gap-1.5 lg:hidden"
        >
          <div className={chipClass}>
            <AssigneeText
              task={task}
              users={users}
              onChange={(userId) => canEdit && onFieldChange('assignedToId', userId)}
            />
          </div>
          <PriorityMenu
            priority={task.priority}
            onChange={(priority) => onFieldChange('priority', priority)}
            disabled={!canEdit}
          />
          <div className={chipClass}>
            {task.type === 'BUG' ? (
              <Bug className="size-3.5" />
            ) : (
              <SquareCheckBig className="size-3.5" />
            )}
            <TaskTypeSelect
              type={task.type}
              isDraft={false}
              onChange={(type) => canEdit && onFieldChange('type', type)}
            />
          </div>
          <div className="relative">
            <button
              type="button"
              disabled={!canEdit}
              onClick={() => dueDateInputRef.current?.click()}
              className={`${chipClass} cursor-pointer ${task.dueDate ? '' : 'border-dashed text-muted'} disabled:cursor-default disabled:hover:bg-white`}
            >
              <CalendarDays className="size-3.5" />
              {formatDueDate(task.dueDate)}
            </button>
            <DateInput
              ref={dueDateInputRef}
              type="date"
              aria-label="Task due date"
              value={task.dueDate ? task.dueDate.slice(0, 10) : ''}
              onChange={(event) => onFieldChange('dueDate', event.target.value || null)}
              disabled={!canEdit}
              tabIndex={-1}
              className="pointer-events-none absolute bottom-0 left-1/2 size-px opacity-0"
            />
          </div>
          {task.deliverable?.name ? (
            <div className={chipClass}>
              <Link2 className="size-3.5" />
              {task.deliverable.name}
            </div>
          ) : null}
        </div>
      </div>
    </header>
  )
}
