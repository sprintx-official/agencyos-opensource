import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { UserAvatar } from '@/shared/components/user-avatar'
import { formatDate } from '@/shared/lib/format'
import { daysUntil } from '@/shared/components/checklist/helpers'
import { useTeamTasks } from '../hooks/use-team-widgets'
import type { ListStatus, ScopeArgs, TaskDTO } from '../types'
import { PopoverSelect } from './popover-select'
import { RowsSkeleton } from './skeletons'

const PRIORITY: Record<string, { label: string; className: string }> = {
  HIGH: { label: 'High', className: 'bg-tag-red text-tag-red-text' },
  MEDIUM: { label: 'Medium', className: 'bg-tag-amber text-tag-amber-text' },
  LOW: { label: 'Low', className: 'bg-warm text-muted' },
}

const STATUS: Record<string, { label: string; className: string }> = {
  TODO: { label: 'To Do', className: 'bg-warm text-muted' },
  IN_PROGRESS: { label: 'In Progress', className: 'bg-tag-blue text-tag-blue-text' },
  IN_REVIEW: { label: 'In Review', className: 'bg-tag-purple text-tag-purple-text' },
  DONE: { label: 'Done', className: 'bg-tag-green text-tag-green-text' },
}

const FILTERS: { id: ListStatus; label: string }[] = [
  { id: 'active', label: 'Not completed' },
  { id: 'completed', label: 'Completed' },
  { id: 'all', label: 'All' },
]

function dueDotClass(dueDate: string): string {
  const days = daysUntil(dueDate)
  if (days < 0) return 'bg-tag-red-text'
  if (days <= 2) return 'bg-tag-amber-text'
  return 'bg-tag-green-text'
}

function TaskRow({ task, onOpen }: { task: TaskDTO; onOpen: (id: string) => void }) {
  const prio = PRIORITY[task.priority] ?? PRIORITY.MEDIUM
  const stat = STATUS[task.status] ?? STATUS.TODO
  return (
    <button
      type="button"
      onClick={() => onOpen(task.id)}
      className="w-full text-left px-5 py-3 hover:bg-warm/50 transition-colors"
    >
      <p className="text-sm font-medium text-ink truncate" title={task.title}>
        {task.title}
      </p>
      <span className="flex flex-wrap items-center gap-1.5 mt-1">
        <span
          className={`inline-flex items-center text-[10px] font-medium px-2 py-0.5 rounded-full ${stat.className}`}
        >
          {stat.label}
        </span>
        <span
          className={`inline-flex items-center text-[10px] font-medium px-2 py-0.5 rounded-full ${prio.className}`}
        >
          {prio.label}
        </span>
      </span>
      <div className="flex items-center justify-between gap-2 mt-2">
        <span className="flex items-center gap-1.5 min-w-0">
          <UserAvatar
            name={`${task.assignee.firstName} ${task.assignee.lastName}`}
            src={task.assignee.avatarUrl}
            userId={task.assignee.id}
            size="xs"
          />
          <span className="text-[11px] text-muted truncate">
            {task.assignee.firstName} {task.assignee.lastName}
          </span>
        </span>
        {task.dueDate && (
          <span className="flex items-center gap-1.5 shrink-0 text-[11px] text-muted">
            <span className={`w-1.5 h-1.5 rounded-full ${dueDotClass(task.dueDate)}`} />
            {formatDate(task.dueDate)}
          </span>
        )}
      </div>
      {task.project && (
        <p className="text-[11px] text-muted mt-1 truncate" title={task.project.name}>
          {task.project.name}
        </p>
      )}
    </button>
  )
}

function SectionHeading({ children }: { children: React.ReactNode }) {
  return (
    <p className="px-5 pt-3 pb-1 text-[10px] font-medium text-muted uppercase tracking-wider">
      {children}
    </p>
  )
}

export function TeamTasksCard({ scope }: { scope: ScopeArgs }) {
  const navigate = useNavigate()
  const location = useLocation()
  const [status, setStatus] = useState<ListStatus>('active')
  const { data, isLoading } = useTeamTasks(scope, status)
  const items = data ?? []

  const openTask = (id: string) =>
    navigate(`/tasks/${id}`, { state: { backgroundLocation: location } })

  const withDeadline = items
    .filter((t) => t.dueDate)
    .sort((a, b) => new Date(a.dueDate!).getTime() - new Date(b.dueDate!).getTime())
  const noDue = items.filter((t) => !t.dueDate)

  return (
    <div className="bg-white border border-border rounded-xl">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-border">
        <h2 className="text-sm font-semibold text-ink">Team tasks · {items.length}</h2>
        <PopoverSelect
          ariaLabel="Filter tasks by status"
          value={status}
          options={FILTERS}
          onChange={(id) => setStatus(id as ListStatus)}
          searchable={false}
        />
      </div>

      <div className="max-h-[860px] overflow-y-auto">
        {isLoading ? (
          <div className="p-5">
            <RowsSkeleton rows={5} />
          </div>
        ) : !items.length ? (
          <p className="text-sm text-muted py-8 text-center">No tasks in this period</p>
        ) : (
          <div>
            {withDeadline.length > 0 && (
              <>
                <SectionHeading>With deadline</SectionHeading>
                <div className="divide-y divide-border">
                  {withDeadline.map((task) => (
                    <TaskRow key={task.id} task={task} onOpen={openTask} />
                  ))}
                </div>
              </>
            )}
            {noDue.length > 0 && (
              <>
                <SectionHeading>No due date</SectionHeading>
                <div className="divide-y divide-border">
                  {noDue.map((task) => (
                    <TaskRow key={task.id} task={task} onOpen={openTask} />
                  ))}
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
