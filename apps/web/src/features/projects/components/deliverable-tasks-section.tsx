import { useState, useMemo } from 'react'
import { isBdEquivalent } from '@agencyos/types'
import { useNavigate, useLocation } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { extractErrorMessage } from '@/shared/lib/api'
import { useAuthStore } from '@/shared/lib/auth'
import { taskPriorityBadge } from '@/shared/lib/constants'
import { UserAvatar } from '@/shared/components/user-avatar'
import { KanbanView } from '@/features/tasks/components/kanban-view'
import type { TaskInfo } from '@/features/tasks/types'
import {
  type DeliverableTask,
  useCreateDeliverableTask,
  useDeleteTask,
  useDeliverableTasks,
  useSetTaskStatus,
} from '../api/deliverable-tasks'

type ViewMode = 'list' | 'kanban'

interface DeliverableTasksSectionProps {
  projectId: string
  deliverableId: string
}

export function DeliverableTasksSection({
  projectId,
  deliverableId,
}: DeliverableTasksSectionProps) {
  const navigate = useNavigate()
  const location = useLocation()
  const queryClient = useQueryClient()
  const openTask = (taskId: string) =>
    navigate(`/tasks/${taskId}`, { state: { backgroundLocation: location } })
  const userRole = useAuthStore((s) => s.user?.role)
  const userId = useAuthStore((s) => s.user?.id)
  const canCreateTasks = userRole === 'OWNER' || isBdEquivalent(userRole) || userRole === 'BUILDER'
  const [view, setView] = useState<ViewMode>('list')

  const { data: tasksData, isLoading } = useDeliverableTasks(deliverableId)

  const createAndOpenMutation = useCreateDeliverableTask(
    { projectId, deliverableId, assignedToId: userId },
    {
      onSuccess: (newTask) => {
        queryClient.invalidateQueries({ queryKey: ['tasks', { deliverableId }] })
        openTask(newTask.id)
      },
      onError: (error) => toast.error(extractErrorMessage(error, 'Failed to create task')),
    },
  )

  const toggleStatusMutation = useSetTaskStatus({
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks', { deliverableId }] })
    },
    onError: () => toast.error('Failed to update status'),
  })

  const deleteMutation = useDeleteTask({
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks', { deliverableId }] })
      toast.success('Task deleted')
    },
    onError: () => toast.error('Failed to delete task'),
  })

  const tasks = Array.from(new Map((tasksData || []).map((t) => [t.id, t])).values())
  const activeTasks = tasks.filter((t) => t.status !== 'DONE')
  const doneTasks = tasks.filter((t) => t.status === 'DONE')
  const sortedTasks = [...activeTasks, ...doneTasks]

  const tasksAsTaskInfo: TaskInfo[] = useMemo(
    () =>
      tasks.map((t) => ({
        ...t,
        isRecurring: false,
        recurringInterval: null,
        startDate: null,
        timeEstimate: null,
        releaseNotes: null,
        demoRecordingUrl: null,
        stepsToReproduce: null,
        reproduceEvidenceUrl: null,
        rootCause: null,
        howItIsFixed: null,
        fixedEvidenceUrl: null,
        assignedToId: t.assignedTo?.id ?? '',
        assignedById: '',
        projectId: projectId,
        deliverableId: deliverableId,
        accountId: null,
        completedAt: t.status === 'DONE' ? new Date().toISOString() : null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        assignedTo: t.assignedTo,
      })),
    [tasks, projectId, deliverableId],
  )

  const handleKanbanEdit = (task: TaskInfo) => {
    openTask(task.id)
  }

  return (
    <div className="bg-white border border-border rounded-xl">
      <div className="flex items-center justify-between px-5 py-4 border-b border-border">
        <h3 className="text-xl" style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}>
          Tasks
          {tasks.length > 0 && (
            <span className="text-sm text-muted font-sans ml-2">
              {doneTasks.length}/{tasks.length}
            </span>
          )}
        </h3>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-0.5 border border-border rounded-md p-0.5">
            <button
              onClick={() => setView('list')}
              className={`p-1 rounded transition-colors ${
                view === 'list' ? 'bg-ink text-white' : 'text-muted hover:text-ink'
              }`}
              title="List view"
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <line x1="8" y1="6" x2="21" y2="6" />
                <line x1="8" y1="12" x2="21" y2="12" />
                <line x1="8" y1="18" x2="21" y2="18" />
                <line x1="3" y1="6" x2="3.01" y2="6" />
                <line x1="3" y1="12" x2="3.01" y2="12" />
                <line x1="3" y1="18" x2="3.01" y2="18" />
              </svg>
            </button>
            <button
              onClick={() => setView('kanban')}
              className={`p-1 rounded transition-colors ${
                view === 'kanban' ? 'bg-ink text-white' : 'text-muted hover:text-ink'
              }`}
              title="Kanban view"
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect x="3" y="3" width="7" height="18" rx="1" />
                <rect x="14" y="3" width="7" height="12" rx="1" />
              </svg>
            </button>
          </div>

          {canCreateTasks && (
            <button
              data-manage="tasks"
              onClick={() => createAndOpenMutation.mutate()}
              disabled={createAndOpenMutation.isPending}
              className="text-xs text-muted hover:text-ink transition-colors flex items-center gap-1 disabled:opacity-50"
            >
              <svg
                width="12"
                height="12"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
              {createAndOpenMutation.isPending ? 'Creating...' : 'Add Task'}
            </button>
          )}
        </div>
      </div>

      {isLoading ? (
        <div className="px-5 py-8 text-center">
          <div className="w-4 h-4 border-2 border-ink/20 border-t-ink rounded-full animate-spin mx-auto" />
        </div>
      ) : tasks.length === 0 ? (
        <div className="px-5 py-8 text-center">
          <p className="text-muted text-sm">No tasks yet</p>
        </div>
      ) : view === 'kanban' ? (
        <div className="p-4">
          <KanbanView tasks={tasksAsTaskInfo} onEdit={handleKanbanEdit} />
        </div>
      ) : (
        <div className="divide-y divide-border">
          {sortedTasks.map((task) => (
            <TaskRow
              key={task.id}
              task={task}
              onToggle={() => {
                const newStatus = task.status === 'DONE' ? 'TODO' : 'DONE'
                toggleStatusMutation.mutate({ id: task.id, status: newStatus })
              }}
              onEdit={() => openTask(task.id)}
              onDelete={() => deleteMutation.mutate(task.id)}
            />
          ))}
        </div>
      )}
    </div>
  )
}

function TaskRow({
  task,
  onToggle,
  onEdit,
  onDelete,
}: {
  task: DeliverableTask
  onToggle: () => void
  onEdit: () => void
  onDelete: () => void
}) {
  const isDone = task.status === 'DONE'
  const priority = taskPriorityBadge[task.priority]
  const assigneeName = task.assignedTo
    ? `${task.assignedTo.firstName} ${task.assignedTo.lastName}`
    : null

  const formattedDue = task.dueDate
    ? new Date(task.dueDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    : null

  const isOverdue = task.dueDate && !isDone && new Date(task.dueDate) < new Date()

  return (
    <div className="group flex items-center gap-3 px-5 py-2.5 hover:bg-warm/30 transition-colors">
      <button
        data-manage-value="tasks"
        onClick={onToggle}
        className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
          isDone ? 'bg-ink border-ink text-white' : 'border-border hover:border-ink/40'
        }`}
      >
        {isDone && (
          <svg
            width="10"
            height="10"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <polyline points="20 6 9 17 4 12" />
          </svg>
        )}
      </button>

      <div className="flex-1 min-w-0">
        <span className={`text-sm ${isDone ? 'line-through text-muted' : ''}`}>{task.title}</span>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {priority && (
          <span
            className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${priority.bg} ${priority.text}`}
          >
            {priority.label}
          </span>
        )}

        {formattedDue && (
          <span className={`text-[10px] ${isOverdue ? 'text-red-500 font-medium' : 'text-muted'}`}>
            {formattedDue}
          </span>
        )}

        {assigneeName && (
          <UserAvatar
            name={assigneeName}
            src={task.assignedTo?.avatarUrl}
            userId={task.assignedTo?.id}
            size="xs"
          />
        )}

        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          <button
            data-manage="projects"
            onClick={onEdit}
            className="p-1 text-muted hover:text-ink transition-colors"
            title="Edit"
          >
            <svg
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
            </svg>
          </button>
          <button
            data-manage="projects"
            onClick={onDelete}
            className="p-1 text-muted hover:text-red-500 transition-colors"
            title="Delete"
          >
            <svg
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polyline points="3 6 5 6 21 6" />
              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  )
}
