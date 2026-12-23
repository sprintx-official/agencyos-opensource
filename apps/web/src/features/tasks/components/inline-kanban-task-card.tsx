import { useMemo, useRef, useState } from 'react'
import { KanbanCardContext } from './kanban-card-context'
import { KanbanAssigneeMenu } from './kanban-assignee-menu'
import { KanbanCardHeader } from './kanban-card-header'
import { UserAvatar } from '@/shared/components/user-avatar'
import { taskPriorityBadge } from '@/shared/lib/constants'
import { formatHours } from '../tasks.utils'
import { KanbanTagField } from './kanban-tag-field'
import type { ProjectInfo, TaskInfo } from '../types'
import { useAssignableUsers } from '../hooks/use-assignable-users'
import { useDeliverableOptions } from '../hooks/use-deliverable-options'
import { KanbanCardScopeModal } from './kanban-card-scope-modal'
import {
  parseTimeEstimate,
  stop,
  type Editor,
  type MenuPosition,
  type TaskPatch,
} from './kanban-card-fields'
import { DateField, FieldMenu, MetaRow, PriorityFlag } from './kanban-card-primitives'

interface InlineKanbanTaskCardProps {
  task: TaskInfo
  projects: ProjectInfo[]
  canEdit: boolean
  onOpen: () => void
  onSave: (taskId: string, data: TaskPatch) => Promise<unknown>
  onMore?: (x: number, y: number) => void
  onTagsChanged: () => void
}

export function InlineKanbanTaskCard({
  task,
  projects,
  canEdit,
  onOpen,
  onSave,
  onTagsChanged,
  onMore,
}: InlineKanbanTaskCardProps) {
  // Options follow the task's own project, so a multi-project board never mixes people.
  const users = useAssignableUsers(task.projectId)
  const deliverables = useDeliverableOptions(task.projectId)
  const projectName = task.projectId
    ? (projects.find((project) => project.id === task.projectId)?.name ??
      (task.project?.id === task.projectId ? task.project.name : null))
    : null
  const deliverableName = task.deliverableId
    ? (deliverables.find((deliverable) => deliverable.id === task.deliverableId)?.name ??
      (task.deliverable?.id === task.deliverableId ? task.deliverable.name : null))
    : null
  const [editor, setEditor] = useState<Editor>(null)
  const [menuPosition, setMenuPosition] = useState<MenuPosition | null>(null)
  const [expanded, setExpanded] = useState(false)
  const trigger = useRef<HTMLElement | null>(null)
  const [scopePosition, setScopePosition] = useState<MenuPosition | null>(null)
  const closeEditor = () => {
    setEditor(null)
    setMenuPosition(null)
  }
  const [scopeOpen, setScopeOpen] = useState(false)
  const [estimate, setEstimate] = useState(task.timeEstimate?.toString() ?? '')
  const [assigneeQuery, setAssigneeQuery] = useState('')
  const estimateRef = useRef<HTMLInputElement>(null)
  const cancelEstimate = useRef(false)
  const totalLogged = useMemo(
    () => task.timeEntries?.reduce((sum, entry) => sum + Number(entry.hours), 0) ?? 0,
    [task.timeEntries],
  )

  const save = async (data: TaskPatch) => {
    const anchor = editor ? trigger.current : null
    setEditor(null)
    setMenuPosition(null)
    await onSave(task.id, data)
    anchor?.focus()
  }

  const openEditor = (next: Editor, event: React.MouseEvent | React.KeyboardEvent) => {
    stop(event)
    if (!canEdit) return
    setScopeOpen(false)
    if (editor === next) {
      setEditor(null)
      setMenuPosition(null)
      return
    }
    trigger.current = event.currentTarget as HTMLElement
    const rect = event.currentTarget.getBoundingClientRect()
    if (next === 'assignee') setAssigneeQuery('')
    const menuHeight = next === 'assignee' ? 304 : 184
    const top =
      window.innerHeight - rect.bottom < menuHeight
        ? Math.max(8, rect.top - menuHeight)
        : rect.bottom + 6
    setEditor(next)
    setMenuPosition({ left: Math.max(8, Math.min(rect.left, window.innerWidth - 224)), top })
  }

  const openScopeEditor = (event: React.MouseEvent | React.KeyboardEvent) => {
    stop(event)
    if (!canEdit) return
    closeEditor()
    trigger.current = event.currentTarget as HTMLElement
    const rect = event.currentTarget.getBoundingClientRect()
    setScopePosition({
      left: Math.max(8, Math.min(rect.left, window.innerWidth - 320)),
      top: window.innerHeight - rect.bottom < 270 ? Math.max(8, rect.top - 270) : rect.bottom + 6,
    })
    setScopeOpen(true)
  }

  const commitEstimate = async () => {
    if (cancelEstimate.current) {
      cancelEstimate.current = false
      return
    }
    const nextEstimate = parseTimeEstimate(estimate)
    if (nextEstimate !== task.timeEstimate) await onSave(task.id, { timeEstimate: nextEstimate })
    setEstimate(nextEstimate?.toString() ?? '')
  }

  const assigneeName = task.assignedTo
    ? `${task.assignedTo.firstName} ${task.assignedTo.lastName}`.trim()
    : 'Unassigned'
  const priority = taskPriorityBadge[task.priority]
  const assigneeOptions = useMemo(() => {
    const seen = new Set<string>()
    const query = assigneeQuery.trim().toLowerCase()
    return users.filter((user) => {
      if (user.status !== 'ACTIVE' || seen.has(user.id)) return false
      seen.add(user.id)
      return !query || `${user.firstName} ${user.lastName}`.toLowerCase().includes(query)
    })
  }, [assigneeQuery, users])

  return (
    <article className="relative" data-editor-open={editor !== null || scopeOpen || undefined}>
      <KanbanCardHeader
        task={task}
        canEdit={canEdit}
        expanded={expanded}
        onExpand={() => setExpanded((value) => !value)}
        onOpen={onOpen}
        onSave={save}
        onMore={onMore}
      />
      {(projectName || expanded) && (
        <div
          data-kanban-field="project"
          role={canEdit ? 'button' : undefined}
          tabIndex={canEdit ? 0 : undefined}
          title="Project & deliverable"
          aria-label="Project & deliverable"
          onPointerDown={stop}
          onClick={canEdit ? openScopeEditor : undefined}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault()
              openScopeEditor(event)
            }
          }}
          className={`mb-2 truncate text-xs leading-5 text-muted ${canEdit ? 'cursor-pointer hover:text-ink' : ''}`}
        >
          <span data-project-value>In {projectName ?? 'No project'}</span>
        </div>
      )}
      <KanbanCardContext task={task} onOpen={onOpen} />

      {(task.assignedTo || expanded) && (
        <MetaRow
          field="assignee"
          label="Assignee"
          editable={canEdit}
          onActivate={canEdit ? (event) => openEditor('assignee', event) : undefined}
        >
          <div className="relative min-w-0">
            <div className="flex max-w-[190px] items-center gap-1.5 text-left">
              {task.assignedTo ? (
                <UserAvatar
                  name={assigneeName}
                  src={task.assignedTo.avatarUrl}
                  userId={task.assignedTo.id}
                  size="xs"
                />
              ) : (
                <span className="flex h-5 w-5 items-center justify-center rounded-full border border-dashed border-border text-[11px] text-muted">
                  +
                </span>
              )}
              <span className="truncate text-xs text-ink">{assigneeName}</span>
            </div>
            {editor === 'assignee' && (
              <KanbanAssigneeMenu
                position={menuPosition}
                trigger={trigger.current}
                onClose={closeEditor}
                query={assigneeQuery}
                onQuery={setAssigneeQuery}
                users={assigneeOptions}
                onSelect={(id) => void save({ assignedToId: id })}
              />
            )}
          </div>
        </MetaRow>
      )}

      <MetaRow
        field="priority"
        label="Priority"
        editable={canEdit}
        onActivate={canEdit ? (event) => openEditor('priority', event) : undefined}
      >
        <div className="relative">
          <span
            data-priority-value
            className={`flex max-w-full items-center gap-1.5 truncate text-[13px] font-normal ${priority.text}`}
          >
            <PriorityFlag /> {priority.label}
          </span>
          {editor === 'priority' && (
            <FieldMenu position={menuPosition} trigger={trigger.current} onClose={closeEditor}>
              {Object.entries(taskPriorityBadge).map(([value, badge]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => void save({ priority: value })}
                  className={`flex w-full cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-2 text-left text-xs hover:bg-warm ${badge.text}`}
                >
                  <PriorityFlag />
                  {badge.label}
                </button>
              ))}
            </FieldMenu>
          )}
        </div>
      </MetaRow>

      {task.projectId && (deliverableName || expanded) && (
        <MetaRow
          field="deliverable"
          label="Deliverable"
          editable={canEdit}
          onActivate={canEdit ? openScopeEditor : undefined}
        >
          <span data-deliverable-value className="block max-w-full truncate text-xs text-ink">
            {deliverableName ?? 'No deliverable'}
          </span>
        </MetaRow>
      )}

      {(task.startDate || task.dueDate || expanded) && (
        <div className="flex min-w-0 items-center [&>div]:min-w-0 [&>div]:flex-1">
          {(task.startDate || expanded) && (
            <DateField
              label="Start"
              value={task.startDate}
              editor="startDate"
              activeEditor={editor}
              canEdit={canEdit}
              onOpen={openEditor}
              onClose={() => {
                setEditor(null)
                setMenuPosition(null)
              }}
              onSave={(data) => onSave(task.id, data)}
            />
          )}
          {(task.dueDate || expanded) && (
            <DateField
              label="Due"
              value={task.dueDate}
              editor="dueDate"
              activeEditor={editor}
              canEdit={canEdit}
              onOpen={openEditor}
              onClose={() => {
                setEditor(null)
                setMenuPosition(null)
              }}
              onSave={(data) => onSave(task.id, data)}
            />
          )}
        </div>
      )}

      {(expanded || !!task.timeEstimate) && (
        <MetaRow
          field="timeEstimate"
          label="Estimate"
          editable={canEdit}
          onActivate={canEdit ? () => estimateRef.current?.focus() : undefined}
        >
          <input
            ref={estimateRef}
            aria-label="Time estimate"
            value={estimate}
            inputMode="decimal"
            onClick={stop}
            onPointerDown={stop}
            onChange={(event) => setEstimate(event.target.value)}
            onBlur={() => void commitEstimate()}
            onKeyDown={(event) => {
              stop(event)
              if (event.key === 'Enter') event.currentTarget.blur()
              if (event.key === 'Escape') {
                cancelEstimate.current = true
                setEstimate(task.timeEstimate?.toString() ?? '')
                event.currentTarget.blur()
              }
            }}
            disabled={!canEdit}
            placeholder="Estimate"
            className="h-6 w-full cursor-text rounded-md border border-transparent bg-transparent px-1.5 text-left text-xs tabular-nums text-ink outline-none transition-colors focus:border-accent disabled:cursor-default"
          />
        </MetaRow>
      )}

      {(expanded || totalLogged > 0) && (
        <MetaRow field="timeLogged" label="Logged">
          <span className="block max-w-full truncate text-xs tabular-nums text-ink">
            {formatHours(totalLogged)}
          </span>
        </MetaRow>
      )}

      {(expanded || !!task.tags?.length) && (
        <KanbanTagField
          task={task}
          canEdit={canEdit}
          open={editor === 'tags'}
          position={menuPosition}
          onActivate={(event) => openEditor('tags', event)}
          onTagsChanged={onTagsChanged}
          onOpenChange={(open, element) => {
            if (!open) {
              closeEditor()
              return
            }
            if (element) {
              trigger.current = element
              const rect = element.getBoundingClientRect()
              setMenuPosition({
                left: Math.max(8, Math.min(rect.left, window.innerWidth - 224)),
                top: Math.max(8, Math.min(rect.bottom + 6, window.innerHeight - 240)),
              })
            }
            setEditor('tags')
          }}
        />
      )}

      <KanbanCardScopeModal
        open={scopeOpen}
        position={scopePosition}
        trigger={trigger.current}
        projects={projects}
        projectId={task.projectId ?? null}
        deliverableId={task.deliverableId ?? null}
        onClose={() => setScopeOpen(false)}
        onSave={(data) => onSave(task.id, data)}
      />
    </article>
  )
}
