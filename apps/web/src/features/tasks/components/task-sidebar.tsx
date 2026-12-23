import { SelectMenu } from '@/shared/components/select-menu'
import { taskPropertyControl, taskPropertySelect } from './task-property-styles'
import { useState, useRef, useMemo, useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import {
  Building2,
  CalendarDays,
  ClipboardCheck,
  Clock3,
  Flag,
  FolderKanban,
  PackageCheck,
  Repeat2,
  UserRound,
  type LucideIcon,
} from 'lucide-react'
import { toast } from 'sonner'
import type { AuthUser } from '@agencyos/types'
import { taskPriorityBadge } from '@/shared/lib/constants'
import { TaskTimer } from './task-timer'
import { canManageTaskTimeEntryUser, canTrackTaskTimeFor } from './task-permissions'
import { TaskTimeEntriesManager } from './task-time-entries-manager'
import { SidebarSearchSelect } from './sidebar-search-select'
import { withCurrentOption } from './task-sidebar-options'
import { TaskPropertyTags } from './task-property-tags'
import { AssigneeText } from './task-header-assignee'
import { TaskTypeSelect } from './task-type-select'
import { removeTaskTag } from '../api'
import { useDeliverableOptions } from '../hooks/use-deliverable-options'
import type { TaskInfo, UserInfo } from '../types'
import { ClickToEditDate, ClickToEditNumber } from './task-property-editors'

interface TaskSidebarProps {
  task: TaskInfo
  projects: Array<{ id: string; name: string }>
  accounts: Array<{ id: string; name: string }>
  onFieldChange: (key: string, value: unknown) => void
  canEdit?: boolean
  isDraft?: boolean
  user?: AuthUser | null
  users?: UserInfo[]
  ledMemberIds?: Set<string>
  initialTimeLogsOpen?: boolean
  initialTimeLogDate?: string
  inlineOnDesktop?: boolean
}

const PRIORITY_OPTIONS = [
  { value: 'HIGH', label: 'High' },
  { value: 'MEDIUM', label: 'Medium' },
  { value: 'LOW', label: 'Low' },
]

const FIELD_ROW =
  'flex items-center justify-between py-1 lg:-ml-2 lg:min-h-[34px] lg:justify-start lg:gap-2.5 lg:rounded-lg lg:px-2 lg:py-0 lg:hover:bg-surface'

function formatTaskDate(iso: string | null): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

function PropertyLabel({ icon: Icon, children }: { icon: LucideIcon; children: React.ReactNode }) {
  return (
    <span
      data-testid="task-property-label"
      className="inline-flex items-center text-xs text-muted lg:w-[118px] lg:flex-none lg:gap-1.5"
    >
      <Icon className="hidden size-3.5 opacity-80 lg:block" />
      {children}
    </span>
  )
}

export function TaskSidebar({
  task,
  projects,
  accounts,
  onFieldChange,
  canEdit = true,
  isDraft = false,
  user = null,
  users = [],
  ledMemberIds = new Set(),
  initialTimeLogsOpen = false,
  initialTimeLogDate,
  inlineOnDesktop = false,
}: TaskSidebarProps) {
  const queryClient = useQueryClient()
  const [timeLogsOpen, setTimeLogsOpen] = useState(initialTimeLogsOpen)
  const loggedButtonRef = useRef<HTMLButtonElement>(null)
  const totalLogged = useMemo(
    () => (task.timeEntries || []).reduce((sum, e) => sum + Number(e.hours), 0),
    [task.timeEntries],
  )

  const isOverdue = task.dueDate && task.status !== 'DONE' && new Date(task.dueDate) < new Date()
  const canTrackTime = canTrackTaskTimeFor(task, user)
  const canManageTimeEntries = canManageTaskTimeEntryUser(user, task.assignedToId, ledMemberIds)
  const timerDisabledReason =
    user?.role === 'BUILDER' && !canTrackTime
      ? 'Builders need both a project and deliverable to track time'
      : null

  useEffect(() => {
    if (initialTimeLogsOpen && canManageTimeEntries) setTimeLogsOpen(true)
  }, [canManageTimeEntries, initialTimeLogsOpen])

  const deliverables = useDeliverableOptions(!inlineOnDesktop && canEdit ? task.projectId : null)

  const projectOptions = withCurrentOption(projects, task.projectId, task.project?.name)
  const accountOptions = withCurrentOption(accounts, task.accountId, task.account?.name)
  const deliverableOptions = withCurrentOption(
    deliverables,
    task.deliverableId,
    task.deliverable?.name,
  )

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

  return (
    <div
      data-testid={inlineOnDesktop ? 'task-property-grid' : undefined}
      className={`flex h-full flex-col ${inlineOnDesktop ? 'lg:grid lg:h-auto lg:grid-cols-2 lg:gap-x-6' : ''}`}
    >
      {!isDraft && (
        <div
          data-testid="task-time-property"
          className={inlineOnDesktop ? 'lg:col-start-2 lg:row-start-3 lg:self-center' : undefined}
        >
          <TaskTimer
            taskId={task.id}
            totalLogged={totalLogged}
            estimate={task.timeEstimate}
            canEdit={canEdit && canTrackTime}
            disabledReason={timerDisabledReason}
            onLoggedClick={
              canManageTimeEntries ? () => setTimeLogsOpen((current) => !current) : undefined
            }
            loggedButtonRef={loggedButtonRef}
            compactOnDesktop={inlineOnDesktop}
          />
          {canManageTimeEntries && (
            <TaskTimeEntriesManager
              taskId={task.id}
              assignedUserId={task.assignedToId}
              totalLogged={totalLogged}
              entries={task.timeEntries ?? []}
              users={users}
              actor={user}
              ledMemberIds={ledMemberIds}
              open={timeLogsOpen}
              onClose={() => setTimeLogsOpen(false)}
              anchorRef={loggedButtonRef}
              initialDate={initialTimeLogDate}
            />
          )}
        </div>
      )}

      <div className={`py-3 ${inlineOnDesktop ? 'lg:contents' : ''}`}>
        {inlineOnDesktop ? (
          <div className={`${FIELD_ROW} hidden lg:col-start-1 lg:row-start-1 lg:flex`}>
            <PropertyLabel icon={UserRound}>Assignee</PropertyLabel>
            <AssigneeText
              property
              disabled={!canEdit}
              task={task}
              users={users}
              onChange={(userId) => canEdit && onFieldChange('assignedToId', userId)}
            />
          </div>
        ) : null}
        {inlineOnDesktop ? (
          <div className={`${FIELD_ROW} hidden lg:col-start-1 lg:row-start-2 lg:flex`}>
            <PropertyLabel icon={CalendarDays}>Start</PropertyLabel>
            <ClickToEditDate
              value={task.startDate}
              onChange={(v) => onFieldChange('startDate', v)}
              disabled={!canEdit}
            />
          </div>
        ) : null}
        <div className={`${FIELD_ROW} ${inlineOnDesktop ? 'lg:col-start-1 lg:row-start-3' : ''}`}>
          <PropertyLabel icon={Clock3}>Estimate</PropertyLabel>
          <ClickToEditNumber
            value={task.timeEstimate}
            onChange={(v) => onFieldChange('timeEstimate', v)}
            suffix="h"
            disabled={!canEdit}
          />
        </div>
      </div>

      <div className={`border-t border-border py-3 ${inlineOnDesktop ? 'lg:contents' : ''}`}>
        {inlineOnDesktop ? (
          <div className={`${FIELD_ROW} hidden lg:col-start-2 lg:row-start-1 lg:flex`}>
            <PropertyLabel icon={Flag}>Priority</PropertyLabel>
            <SelectMenu
              ariaLabel="Task priority"
              value={task.priority}
              disabled={!canEdit}
              onChange={(value) => onFieldChange('priority', value)}
              options={PRIORITY_OPTIONS}
              className={`${taskPropertyControl} min-w-0 flex-1 border-none bg-transparent text-left ${taskPriorityBadge[task.priority]?.text ?? 'text-ink'}`}
            />
          </div>
        ) : null}
        <div className={`${FIELD_ROW} ${inlineOnDesktop ? 'lg:hidden' : ''}`}>
          <PropertyLabel icon={CalendarDays}>Start</PropertyLabel>
          <ClickToEditDate
            value={task.startDate}
            onChange={(v) => onFieldChange('startDate', v)}
            disabled={!canEdit}
          />
        </div>
        <div className={`${FIELD_ROW} ${inlineOnDesktop ? 'lg:col-start-2 lg:row-start-2' : ''}`}>
          <PropertyLabel icon={CalendarDays}>Due</PropertyLabel>
          <ClickToEditDate
            value={task.dueDate}
            onChange={(v) => onFieldChange('dueDate', v)}
            overdue={!!isOverdue}
            disabled={!canEdit}
          />
        </div>
      </div>

      {inlineOnDesktop ? (
        <div className={`${FIELD_ROW} hidden lg:col-start-1 lg:row-start-4 lg:flex`}>
          <PropertyLabel icon={ClipboardCheck}>Task type</PropertyLabel>
          <TaskTypeSelect
            property
            disabled={!canEdit}
            type={task.type}
            isDraft={false}
            onChange={(type) => canEdit && onFieldChange('type', type)}
          />
        </div>
      ) : null}

      {!inlineOnDesktop ? (
        <div className="border-t border-border py-3">
          <div className={FIELD_ROW}>
            <PropertyLabel icon={FolderKanban}>Project</PropertyLabel>
            <SidebarSearchSelect
              className={taskPropertySelect}
              options={projectOptions}
              value={task.projectId || ''}
              onChange={(v) => onFieldChange('projectId', v || null)}
              disabled={!canEdit}
            />
          </div>
          {task.projectId ? (
            <div className={FIELD_ROW}>
              <PropertyLabel icon={PackageCheck}>Deliverable</PropertyLabel>
              <SidebarSearchSelect
                className={taskPropertySelect}
                options={deliverableOptions}
                value={task.deliverableId || ''}
                onChange={(v) => onFieldChange('deliverableId', v || null)}
                disabled={!canEdit}
              />
            </div>
          ) : null}
          <div className={FIELD_ROW}>
            <PropertyLabel icon={Building2}>Account</PropertyLabel>
            <SidebarSearchSelect
              className={taskPropertySelect}
              options={accountOptions}
              value={task.accountId || ''}
              onChange={(v) => onFieldChange('accountId', v || null)}
              disabled={!canEdit}
            />
          </div>
        </div>
      ) : null}

      {task.isRecurring && (
        <div
          className={`border-t border-border py-3 ${inlineOnDesktop ? 'lg:order-4 lg:border-t-0 lg:py-0' : ''}`}
        >
          <div className={FIELD_ROW}>
            <PropertyLabel icon={Repeat2}>Recurring</PropertyLabel>
            <span className="px-2 py-1 text-xs font-medium text-ink lg:px-0">
              {task.recurringInterval
                ? task.recurringInterval.charAt(0) + task.recurringInterval.slice(1).toLowerCase()
                : '—'}
            </span>
          </div>
        </div>
      )}

      {!isDraft && (
        <TaskPropertyTags
          task={task}
          canEdit={canEdit}
          inlineOnDesktop={inlineOnDesktop}
          onRemove={handleRemoveTag}
          onTagsChanged={handleTagsChanged}
        />
      )}

      {!isDraft ? (
        <p
          className={`mt-auto border-t border-border pt-3 text-[10px] leading-5 text-muted ${inlineOnDesktop ? 'lg:order-7 lg:col-span-2 lg:mt-0 lg:hidden' : ''}`}
        >
          Created {formatTaskDate(task.createdAt)}
          {task.assignedBy ? ` by ${task.assignedBy.firstName} ${task.assignedBy.lastName}` : ''}
          <br />
          Updated {formatTaskDate(task.updatedAt)}
        </p>
      ) : null}
    </div>
  )
}
