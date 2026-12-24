import { useCanManage } from '@/shared/lib/access'
import { useState, useRef, useCallback, useEffect } from 'react'
import { useParams, useNavigate, useLocation } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { updateTask } from './api'
import {
  useAccountOptionsQuery,
  useDeleteTask,
  useProjectOptionsQuery,
  useTaskQuery,
} from './hooks/use-task-queries'
import { useDeliverableOptions } from './hooks/use-deliverable-options'
import { TaskDetailSummary, TaskDetailTopBar } from './components/task-detail-header'
import { TaskDetailContent, type TaskEditorFocus } from './components/task-detail-content'
import { TaskDetailLayout } from './components/task-detail-layout'
import { TaskDetailSkeleton } from './components/task-detail-skeleton'
import { TaskSidebar } from './components/task-sidebar'
import { ActivityTab } from './components/activity-tab'
import { useLedMemberIds } from '@/shared/hooks/use-led-member-ids'
import { useAssignableUsers } from './hooks/use-assignable-users'
import { useAuthStore } from '@/shared/lib/auth'
import { isClient } from '@/shared/lib/feature-flags'
import { Modal } from '@/shared/components/modal'
import { isTaskRowEditableFor } from './components/task-permissions'
import { taskDetailSaveQueryKeys } from './task-detail-query-keys'
import type { TaskInfo } from './types'
import { ENTITY_DETAIL_OVERLAY_CLASS } from '@/shared/components/entity-detail-shell'
import { TaskCollaborationProvider } from './collaboration/task-collaboration-provider'
import { useTaskCollaboration } from './collaboration/task-collaboration-context'
import { collaboratorColor } from './collaboration/task-collaboration-utils'
import {
  TASK_COLLABORATION_FIELDS,
  type TaskCollaborationField,
} from './collaboration/task-collaboration-types'
import { useTaskTitleConflict } from './collaboration/use-task-title-conflict'
import { TaskDescriptionVersionHistory } from './components/task-description-version-history'

const EMPTY_OPTIONS: Array<{ id: string; name: string }> = []
const TASK_DETAIL_OVERLAY_CLASS = ENTITY_DETAIL_OVERLAY_CLASS
const TASK_DETAIL_PANEL_CLASS =
  'flex h-full w-full flex-col overflow-hidden bg-white shadow-xl sm:h-[90vh] sm:max-h-[960px] sm:w-[90vw] sm:max-w-[1440px] sm:rounded-[14px]'

function NotFoundBlock({ onClose }: { onClose: () => void }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3">
      <p className="text-sm text-muted">Task not found</p>
      <button onClick={onClose} className="text-sm text-ink underline">
        Back to Tasks
      </button>
    </div>
  )
}

function TaskDetailModalContent() {
  const { taskId } = useParams<{ taskId: string }>()
  const navigate = useNavigate()
  const location = useLocation()
  const queryClient = useQueryClient()
  const user = useAuthStore((s) => s.user)
  const mayManageTasks = useCanManage('tasks')
  const readOnly = isClient(user?.role) || !mayManageTasks
  const [localTask, setLocalTask] = useState<TaskInfo | null>(null)
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'unsaved'>('saved')
  const [focusedEditor, setFocusedEditor] = useState<TaskEditorFocus>(null)
  const [showDescriptionHistory, setShowDescriptionHistory] = useState(false)
  const collaboration = useTaskCollaboration()

  const hasBackground = !!(location.state as { backgroundLocation?: unknown } | null)
    ?.backgroundLocation
  const openTimeLogsFromRoute = !!(location.state as { openTimeLogs?: unknown } | null)
    ?.openTimeLogs
  const timeLogDateFromRoute = (location.state as { timeLogDate?: string } | null)?.timeLogDate
  const handleClose = useCallback(() => {
    if (hasBackground) navigate(-1)
    else navigate('/tasks')
  }, [hasBackground, navigate])

  const { data: task, isLoading } = useTaskQuery(taskId)
  const titleConflict = useTaskTitleConflict(taskTitle(task), collaboration.setActiveField)

  const users = useAssignableUsers(task?.projectId, { enabled: !readOnly })

  const ledMemberIds = useLedMemberIds()
  const roleCanEdit = !!task && isTaskRowEditableFor(task, user, readOnly)
  const canEdit = roleCanEdit
  const canComment = roleCanEdit

  const { data: projects = EMPTY_OPTIONS } = useProjectOptionsQuery(!!task && canEdit)
  const { data: accounts = EMPTY_OPTIONS } = useAccountOptionsQuery(!!task && canEdit)

  const selectedProjectId = localTask?.projectId ?? task?.projectId
  const deliverables = useDeliverableOptions(canEdit ? selectedProjectId : null)

  const deleteMutation = useDeleteTask(handleClose)

  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pendingFieldsRef = useRef<Record<string, unknown>>({})

  useEffect(() => {
    if (!task) return
    setLocalTask((prev) => {
      if (!prev) {
        return task
      }
      const pending = pendingFieldsRef.current
      return { ...task, ...pending } as TaskInfo
    })
  }, [task])

  const flushSave = useCallback(async () => {
    const fields = { ...pendingFieldsRef.current }
    if (Object.keys(fields).length === 0) return
    pendingFieldsRef.current = {}
    setSaveStatus('saving')
    try {
      await updateTask(taskId ?? '', fields)
      await Promise.all(
        taskDetailSaveQueryKeys(taskId ?? '').map((queryKey) =>
          queryClient.invalidateQueries({ queryKey }),
        ),
      )
      setSaveStatus('saved')
    } catch {
      setSaveStatus('unsaved')
      toast.error(`Failed to save changes to task (fields: ${Object.keys(fields).join(', ')})`)
    }
  }, [taskId, queryClient])

  const flushSaveRef = useRef<(() => Promise<void>) | null>(null)
  flushSaveRef.current = flushSave

  const handleOpenDescriptionHistory = useCallback(async () => {
    if (!canEdit) return
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current)
      saveTimerRef.current = null
    }
    await flushSave()
    setShowDescriptionHistory(true)
  }, [canEdit, flushSave])

  const handleFieldChange = useCallback(
    (key: string, value: unknown) => {
      if (!canEdit) return
      if (
        collaboration.document &&
        collaboration.provider &&
        TASK_COLLABORATION_FIELDS.includes(key as TaskCollaborationField)
      )
        return
      pendingFieldsRef.current[key] = value
      setLocalTask((prev) => (prev ? ({ ...prev, [key]: value } as TaskInfo) : prev))
      setSaveStatus('unsaved')
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current)
      saveTimerRef.current = setTimeout(() => flushSave(), 2000)
    },
    [flushSave, canEdit, collaboration.document, collaboration.provider],
  )

  const handleTitleChange = useCallback(
    (title: string) => handleFieldChange('title', title),
    [handleFieldChange],
  )

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current)
      void flushSaveRef.current?.()
    }
  }, [])

  if (isLoading) {
    return (
      <Modal open onClose={handleClose} className={TASK_DETAIL_OVERLAY_CLASS}>
        <div className={TASK_DETAIL_PANEL_CLASS}>
          <TaskDetailSkeleton />
        </div>
      </Modal>
    )
  }
  if (!task) {
    return (
      <Modal open onClose={handleClose} className={TASK_DETAIL_OVERLAY_CLASS}>
        <div className={TASK_DETAIL_PANEL_CLASS}>
          <NotFoundBlock onClose={handleClose} />
        </div>
      </Modal>
    )
  }

  const displayTask = localTask ?? task
  if (!displayTask) {
    return (
      <Modal open onClose={handleClose} className={TASK_DETAIL_OVERLAY_CLASS}>
        <div className={TASK_DETAIL_PANEL_CLASS}>
          <TaskDetailSkeleton />
        </div>
      </Modal>
    )
  }

  const textCollaboration =
    collaboration.document && collaboration.provider && user
      ? {
          document: collaboration.document,
          provider: collaboration.provider,
          status: collaboration.status,
          user: {
            id: user.id,
            name: `${user.firstName} ${user.lastName}`.trim(),
            avatarUrl: user.avatarUrl,
            color: collaboratorColor(user.id),
          },
          setActiveField: collaboration.setActiveField,
        }
      : undefined
  const activeTitleConflict = collaboration.status === 'disabled' ? undefined : titleConflict
  const titleCollaborator = collaboration.collaborators.find(
    (collaborator) => collaborator.activeField === 'title',
  )

  return (
    <Modal open onClose={handleClose} className={TASK_DETAIL_OVERLAY_CLASS}>
      <div className={TASK_DETAIL_PANEL_CLASS}>
        {showDescriptionHistory ? (
          <TaskDescriptionVersionHistory
            taskId={displayTask.id}
            title={displayTask.title}
            onClose={() => setShowDescriptionHistory(false)}
            onRestored={() => setLocalTask(null)}
          />
        ) : (
          <TaskDetailLayout
            focusMode={focusedEditor !== null}
            topbar={
              <TaskDetailTopBar
                task={displayTask}
                users={users}
                onTitleChange={handleTitleChange}
                onFieldChange={handleFieldChange}
                onClose={handleClose}
                onDelete={() => deleteMutation.mutate(taskId ?? '')}
                saveStatus={saveStatus}
                canEdit={canEdit}
                projects={projects}
                accounts={accounts}
                deliverables={deliverables}
                titleConflict={activeTitleConflict}
                titleCollaborator={titleCollaborator}
                collaborationStatus={collaboration.status}
                collaborators={collaboration.collaborators}
                canDelete={
                  !readOnly &&
                  !!user &&
                  (user.role !== 'BUILDER' ||
                    displayTask.assignedById === user.id ||
                    ledMemberIds.has(displayTask.assignedToId))
                }
                onDescriptionHistory={
                  canEdit ? () => void handleOpenDescriptionHistory() : undefined
                }
              />
            }
            summary={
              <TaskDetailSummary
                task={displayTask}
                users={users}
                onTitleChange={handleTitleChange}
                onFieldChange={handleFieldChange}
                onClose={handleClose}
                onDelete={() => deleteMutation.mutate(taskId ?? '')}
                saveStatus={saveStatus}
                canEdit={canEdit}
                titleConflict={activeTitleConflict}
                titleCollaborator={titleCollaborator}
                canDelete={
                  !readOnly &&
                  !!user &&
                  (user.role !== 'BUILDER' ||
                    displayTask.assignedById === user.id ||
                    ledMemberIds.has(displayTask.assignedToId))
                }
              />
            }
            content={
              <TaskDetailContent
                task={displayTask}
                onFieldChange={handleFieldChange}
                canEdit={canEdit}
                focusedEditor={focusedEditor}
                onFocusedEditorChange={setFocusedEditor}
                collaboration={textCollaboration}
                onDescriptionHistory={
                  canEdit ? () => void handleOpenDescriptionHistory() : undefined
                }
              />
            }
            properties={
              <TaskSidebar
                task={displayTask}
                projects={projects}
                accounts={accounts}
                onFieldChange={handleFieldChange}
                canEdit={canEdit}
                isDraft={false}
                user={user}
                users={users}
                ledMemberIds={ledMemberIds}
                initialTimeLogsOpen={openTimeLogsFromRoute}
                initialTimeLogDate={timeLogDateFromRoute}
                inlineOnDesktop
              />
            }
            activity={
              <ActivityTab
                taskId={displayTask.id}
                projectId={displayTask.projectId}
                accountId={displayTask.accountId}
                canComment={canComment}
                panel
              />
            }
          />
        )}
      </div>
    </Modal>
  )
}

function taskTitle(task: TaskInfo | undefined): string {
  return task?.title ?? ''
}

export default function TaskDetailModal() {
  const { taskId } = useParams<{ taskId: string }>()
  if (!taskId) return <TaskDetailModalContent />
  return (
    <TaskCollaborationProvider taskId={taskId}>
      <TaskDetailModalContent />
    </TaskCollaborationProvider>
  )
}
