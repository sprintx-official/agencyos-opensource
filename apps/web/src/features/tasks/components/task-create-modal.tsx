import { useState, useCallback, useRef, useEffect } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { extractErrorMessage } from '@/shared/lib/api'
import { useAuthStore } from '@/shared/lib/auth'
import { Modal } from '@/shared/components/modal'
import { TaskHeader } from './task-header'
import { WorkTab } from './work-tab'
import { TaskSidebar } from './task-sidebar'
import { TaskDraftAttachments } from './task-draft-attachments'
import { attachFileToTask, createTask } from '../api'
import { useAccountOptionsQuery, useProjectOptionsQuery } from '../hooks/use-task-queries'
import { useAssignableUsers } from '../hooks/use-assignable-users'
import type { TaskInfo, UserInfo } from '../types'
import type { AuthUser, TaskStatus } from '@agencyos/types'
import type { MessageToTaskDraft } from '@/features/message-to-task/message-to-task-store'

const EMPTY_PROJECTS: Array<{ id: string; name: string }> = []

interface TaskCreateModalProps {
  onClose: () => void
  lockedProjectId?: string
  initialValues?: MessageToTaskDraft
  initialStatus?: TaskStatus
  onCreated?: (taskId: string) => void
}

function authUserToUserInfo(user: AuthUser): UserInfo {
  return {
    id: user.id,
    firstName: user.firstName,
    lastName: user.lastName,
    avatarUrl: user.avatarUrl,
    role: user.role,
    status: 'ACTIVE',
  }
}

function makeDraft(
  lockedProjectId: string | undefined,
  currentUser: AuthUser | null,
  initialValues?: MessageToTaskDraft,
  initialStatus: TaskStatus = 'TODO',
): TaskInfo {
  const currentAssignee = currentUser ? authUserToUserInfo(currentUser) : null

  return {
    id: 'draft',
    title: initialValues?.title ?? 'Untitled Task',
    description: initialValues?.description ?? null,
    status: initialStatus,
    priority: 'MEDIUM',
    type: 'TASK',
    dueDate: null,
    startDate: null,
    timeEstimate: null,
    releaseNotes: null,
    demoRecordingUrl: null,
    stepsToReproduce: null,
    reproduceEvidenceUrl: null,
    rootCause: null,
    howItIsFixed: null,
    fixedEvidenceUrl: null,
    isRecurring: false,
    recurringInterval: null,
    assignedToId: currentAssignee?.id ?? '',
    assignedById: '',
    projectId: lockedProjectId ?? initialValues?.projectId ?? null,
    deliverableId: null,
    accountId: null,
    completedAt: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    assignedTo: currentAssignee,
    assignedBy: null,
    project: null,
    account: null,
    checklistItems: [],
    tags: [],
    attachments: [],
    timeEntries: [],
  }
}

export function TaskCreateModal({
  onClose,
  lockedProjectId,
  initialValues,
  initialStatus,
  onCreated,
}: TaskCreateModalProps) {
  const queryClient = useQueryClient()
  const currentUser = useAuthStore((s) => s.user)
  const [draft, setDraft] = useState<TaskInfo>(() =>
    makeDraft(lockedProjectId, currentUser, initialValues, initialStatus),
  )
  const [draftAttachments, setDraftAttachments] = useState(() => initialValues?.attachments ?? [])
  const createInFlightRef = useRef(false)

  const users = useAssignableUsers(draft.projectId)

  const { data: projects = EMPTY_PROJECTS } = useProjectOptionsQuery()
  const { data: accounts = EMPTY_PROJECTS } = useAccountOptionsQuery()

  useEffect(() => {
    if (draft.assignedToId || !currentUser) return
    const assignedTo = authUserToUserInfo(currentUser)
    setDraft((prev) => ({ ...prev, assignedToId: assignedTo.id, assignedTo }))
  }, [currentUser, draft.assignedToId])

  useEffect(() => {
    if (!draft.assignedToId || draft.assignedTo) return
    const assignedTo = users.find((u) => u.id === draft.assignedToId) ?? null
    if (assignedTo) setDraft((prev) => ({ ...prev, assignedTo }))
  }, [draft.assignedTo, draft.assignedToId, users])

  const createMutation = useMutation({
    mutationFn: async ({
      body,
      attachmentIds,
    }: {
      body: Record<string, unknown>
      attachmentIds: string[]
    }) => {
      const response = await createTask(body)
      const results = await Promise.allSettled(
        attachmentIds.map((attachmentId) => attachFileToTask(response.data.data.id, attachmentId)),
      )
      return {
        taskId: response.data.data.id,
        failedAttachmentCount: results.filter((result) => result.status === 'rejected').length,
      }
    },
    onSuccess: ({ taskId, failedAttachmentCount }) => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] })
      if (failedAttachmentCount > 0) {
        const label = failedAttachmentCount === 1 ? 'attachment' : 'attachments'
        toast.error(`Task created, but ${failedAttachmentCount} ${label} could not be linked`)
      } else {
        toast.success('Task created')
      }
      onCreated?.(taskId)
      onClose()
    },
    onError: (error) => toast.error(extractErrorMessage(error, 'Failed to create task')),
    onSettled: () => {
      createInFlightRef.current = false
    },
  })

  const handleFieldChange = useCallback(
    (key: string, value: unknown) => {
      setDraft((prev) => {
        const updated = { ...prev, [key]: value } as TaskInfo
        if (key === 'projectId') {
          const project = (projects as Array<{ id: string; name: string }>).find(
            (p) => p.id === value,
          )
          updated.project = project ?? null
          if (value !== prev.projectId) {
            updated.deliverableId = null
          }
        }
        if (key === 'accountId') {
          const account = (accounts as Array<{ id: string; name: string }>).find(
            (a) => a.id === value,
          )
          updated.account = account ?? null
        }
        if (key === 'assignedToId') {
          updated.assignedTo = users.find((u) => u.id === value) ?? null
        }
        return updated
      })
    },
    [projects, accounts, users],
  )

  const handleTitleChange = useCallback((title: string) => {
    setDraft((prev) => ({ ...prev, title }))
  }, [])

  const handleCreate = useCallback(() => {
    const title = draft.title.trim()
    if (!title || title === 'Untitled Task') {
      toast.error('Please enter a task title')
      return
    }
    if (!draft.assignedToId) {
      toast.error('Please assign the task to someone')
      return
    }
    if (createInFlightRef.current) return
    createInFlightRef.current = true
    createMutation.mutate({
      body: {
        title,
        description: draft.description || null,
        dueDate: draft.dueDate || null,
        startDate: draft.startDate || null,
        priority: draft.priority,
        type: draft.type,
        status: draft.status,
        assignedToId: draft.assignedToId,
        projectId: draft.projectId || null,
        deliverableId: draft.deliverableId || null,
        accountId: draft.accountId || null,
        timeEstimate: draft.timeEstimate ?? null,
        isRecurring: draft.isRecurring,
        recurringInterval: draft.isRecurring ? draft.recurringInterval || null : null,
        ...(draft.type === 'BUG'
          ? {
              stepsToReproduce: draft.stepsToReproduce || null,
              reproduceEvidenceUrl: draft.reproduceEvidenceUrl || null,
              rootCause: draft.rootCause || null,
            }
          : {}),
      },
      attachmentIds: draftAttachments.map((attachment) => attachment.id),
    })
  }, [draft, draftAttachments, createMutation])

  const [sidebarWidth, setSidebarWidth] = useState(280)
  const sidebarWidthRef = useRef(sidebarWidth)
  sidebarWidthRef.current = sidebarWidth
  const dragListenersRef = useRef<{ onMove: (ev: MouseEvent) => void; onUp: () => void } | null>(
    null,
  )

  useEffect(() => {
    return () => {
      if (dragListenersRef.current) {
        document.removeEventListener('mousemove', dragListenersRef.current.onMove)
        document.removeEventListener('mouseup', dragListenersRef.current.onUp)
      }
    }
  }, [])

  const handleSplitterMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault()
    const startX = e.clientX
    const startWidth = sidebarWidthRef.current
    const onMove = (ev: MouseEvent) => {
      setSidebarWidth(Math.min(480, Math.max(160, startWidth + (startX - ev.clientX))))
    }
    const onUp = () => {
      document.removeEventListener('mousemove', onMove)
      document.removeEventListener('mouseup', onUp)
      dragListenersRef.current = null
    }
    document.addEventListener('mousemove', onMove)
    document.addEventListener('mouseup', onUp)
    dragListenersRef.current = { onMove, onUp }
  }, [])

  const panelClass =
    'flex h-full w-full flex-col overflow-hidden bg-white shadow-xl sm:h-[90vh] sm:max-h-[900px] sm:w-[80vw] sm:rounded-2xl'

  return (
    <Modal open onClose={onClose}>
      <div className={panelClass}>
        <TaskHeader
          task={draft}
          users={users}
          onTitleChange={handleTitleChange}
          onFieldChange={handleFieldChange}
          onClose={onClose}
          onDelete={() => {}}
          saveStatus="saved"
          canEdit
          canDelete={false}
          isDraft
        />

        <div className="flex flex-1 overflow-hidden">
          <div className="flex flex-1 flex-col overflow-y-auto">
            <div className="flex border-b border-border px-7">
              <span className="-mb-px border-b-2 border-b-accent px-4 py-3 text-[13px] font-medium text-ink">
                Work
              </span>
            </div>
            <div className="flex-1 overflow-y-auto p-7">
              <WorkTab
                task={draft}
                onDescriptionChange={(html) => handleFieldChange('description', html)}
                onStepsToReproduceChange={(html) => handleFieldChange('stepsToReproduce', html)}
                onReproduceEvidenceUrlChange={(url) =>
                  handleFieldChange('reproduceEvidenceUrl', url)
                }
                onRootCauseChange={(html) => handleFieldChange('rootCause', html)}
                canEdit
                isDraft
              />
              <TaskDraftAttachments
                attachments={draftAttachments}
                onRemove={(attachmentId) =>
                  setDraftAttachments((current) =>
                    current.filter((attachment) => attachment.id !== attachmentId),
                  )
                }
              />
            </div>
          </div>

          <div
            className="group w-1 shrink-0 cursor-col-resize hover:bg-accent/20 active:bg-accent/30 transition-colors"
            onMouseDown={handleSplitterMouseDown}
          />
          <div
            className="flex shrink-0 flex-col overflow-y-auto p-4"
            style={{ width: sidebarWidth }}
          >
            <TaskSidebar
              task={draft}
              projects={projects}
              accounts={accounts}
              onFieldChange={handleFieldChange}
              canEdit
              isDraft
              user={currentUser}
            />
          </div>
        </div>

        <div className="shrink-0 border-t border-border px-7 py-4 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="border border-border text-ink hover:bg-warm rounded-lg px-4 py-2 text-sm transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleCreate}
            disabled={createMutation.isPending}
            className="bg-accent text-white hover:bg-accent/90 rounded-lg px-4 py-2 text-sm font-medium disabled:opacity-50 transition-colors"
          >
            {createMutation.isPending ? 'Creating...' : 'Create Task'}
          </button>
        </div>
      </div>
    </Modal>
  )
}
