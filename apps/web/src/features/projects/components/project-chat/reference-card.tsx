import { useState } from 'react'
import { useNavigate, useLocation } from 'react-router'
import { toast } from 'sonner'
import { Lock, FileText, Paperclip, OctagonAlert, Calendar, User, CheckSquare } from 'lucide-react'
import { useRequestDocAccess } from '../../api/chat'
import { UserAvatar } from '@/shared/components/user-avatar'
import type { BlockerStatus, MessageReferenceHydrated, TaskStatus } from '@agencyos/types'

interface Props {
  reference: MessageReferenceHydrated
  messageId?: string
}

const BLOCKER_STATUS_LABEL: Record<BlockerStatus, string> = {
  PENDING: 'Pending',
  IN_PROGRESS: 'In progress',
  RESOLVED: 'Resolved',
}

const BLOCKER_STATUS_CLASS: Record<BlockerStatus, string> = {
  PENDING: 'bg-red-50 text-red-600',
  IN_PROGRESS: 'bg-amber-50 text-amber-700',
  RESOLVED: 'bg-green-50 text-green-700',
}

const TASK_STATUS_STYLE: Record<
  TaskStatus,
  { label: string; rail: string; dot: string; text: string }
> = {
  TODO: { label: 'Todo', rail: 'border-l-slate-300', dot: 'bg-slate-400', text: 'text-slate-500' },
  IN_PROGRESS: {
    label: 'In progress',
    rail: 'border-l-amber-400',
    dot: 'bg-amber-500',
    text: 'text-amber-600',
  },
  IN_REVIEW: {
    label: 'In review',
    rail: 'border-l-blue-400',
    dot: 'bg-blue-500',
    text: 'text-blue-600',
  },
  DONE: {
    label: 'Done',
    rail: 'border-l-emerald-500',
    dot: 'bg-emerald-600',
    text: 'text-emerald-700',
  },
}

function lockedLabel(reference: Extract<MessageReferenceHydrated, { allowed: false }>): string {
  switch (reference.type) {
    case 'doc':
      return 'Doc — access required'
    case 'file':
      return 'File — access required'
    case 'blocker':
      return reference.exists ? 'Blocker — no access' : 'Blocker no longer available'
    case 'task':
      return reference.exists ? 'Task — no access' : 'Task no longer available'
  }
}

export function ReferenceCard({ reference, messageId }: Props) {
  const navigate = useNavigate()
  const location = useLocation()
  const [requested, setRequested] = useState(false)
  const requestAccess = useRequestDocAccess(reference.id)
  const requesting = requestAccess.isPending

  if (!reference.allowed) {
    const handleRequest = async () => {
      if (requested || requesting) return
      try {
        await requestAccess.mutateAsync(messageId!)
        setRequested(true)
      } catch (err) {
        const e = err as { response?: { data?: { error?: { code?: string } } } }
        const code = e?.response?.data?.error?.code
        if (code === 'ALREADY_ACCESSIBLE') {
          // Access was granted via another path between mount and click.
          setRequested(true)
          toast.success('You already have access — refresh to view')
        } else {
          toast.error('Could not send access request')
        }
      }
    }

    const Icon =
      reference.type === 'blocker' ? OctagonAlert : reference.type === 'task' ? CheckSquare : Lock
    return (
      <div className="mt-1 flex items-center gap-2 px-3 py-2 rounded-md border border-border bg-surface text-[12px] text-muted">
        <Icon className="w-3.5 h-3.5" aria-hidden="true" />
        <span className="flex-1">{lockedLabel(reference)}</span>
        {reference.type === 'doc' && messageId && (
          <button
            data-manage="conversations"
            type="button"
            disabled={requested || requesting}
            onClick={handleRequest}
            className={`text-[12px] px-2 py-1 rounded transition-colors ${
              requested ? 'text-muted cursor-default' : 'text-ink hover:bg-white'
            }`}
          >
            {requested ? 'Requested' : requesting ? 'Requesting…' : 'Request access'}
          </button>
        )}
      </div>
    )
  }

  if (reference.type === 'file') {
    return (
      <a
        href={reference.storageUrl ?? '#'}
        target="_blank"
        rel="noreferrer"
        className="mt-1 flex items-center gap-2 px-3 py-2 rounded-md border border-border bg-white hover:bg-surface text-[12px]"
      >
        <Paperclip className="w-3.5 h-3.5" aria-hidden="true" />
        <span className="flex-1 truncate">{reference.fileName}</span>
        <span className="text-muted">{formatBytes(reference.fileSize)}</span>
      </a>
    )
  }

  if (reference.type === 'blocker') {
    const assignee = reference.assignedTo
    return (
      <button
        type="button"
        onClick={() =>
          navigate(`/blockers/${reference.id}`, { state: { backgroundLocation: location } })
        }
        className="mt-1 w-full max-w-[500px] text-left flex flex-col gap-1.5 px-3 py-2 rounded-md border border-border bg-white hover:bg-surface text-[12px]"
      >
        <div className="flex items-center gap-2">
          <OctagonAlert className="w-4 h-4 text-red-600 flex-shrink-0" aria-hidden="true" />
          <span className="flex-1 truncate font-semibold text-ink text-[14px]">
            {reference.title}
          </span>
          <span
            className={`text-[10px] font-medium px-1.5 py-0.5 rounded flex-shrink-0 ${BLOCKER_STATUS_CLASS[reference.status]}`}
          >
            {BLOCKER_STATUS_LABEL[reference.status]}
          </span>
        </div>
        <div className="flex items-center gap-3 text-[11px] text-muted pl-6">
          <span className="flex items-center gap-1.5">
            {assignee ? (
              <>
                <UserAvatar
                  name={`${assignee.firstName} ${assignee.lastName}`}
                  src={assignee.avatarUrl}
                  size="sm"
                  userId={assignee.id}
                />
                {assignee.firstName} {assignee.lastName}
              </>
            ) : (
              <>
                <User className="w-3 h-3" aria-hidden="true" />
                Unassigned
              </>
            )}
          </span>
          {reference.dueDate && (
            <span className="flex items-center gap-1">
              <Calendar className="w-3 h-3" aria-hidden="true" />
              {formatDate(reference.dueDate)}
            </span>
          )}
        </div>
        {reference.description?.trim() && (
          <p className="pl-6 text-[12px] text-ink/80 line-clamp-2">{reference.description}</p>
        )}
      </button>
    )
  }

  if (reference.type === 'task') {
    const assignee = reference.assignedTo
    const descSnippet = reference.description ? stripHtml(reference.description) : ''
    const status = TASK_STATUS_STYLE[reference.status]
    return (
      <button
        type="button"
        onClick={() =>
          navigate(`/tasks/${reference.id}`, { state: { backgroundLocation: location } })
        }
        className={`mt-1 flex w-full max-w-[500px] flex-col gap-1.5 rounded-lg border border-l-[3px] border-border bg-white px-3 py-2.5 text-left text-[12px] transition-colors hover:bg-surface ${status.rail}`}
      >
        <div className="flex min-w-0 items-center gap-2">
          <span className="min-w-0 flex-1 truncate text-[14px] font-semibold text-ink">
            {reference.title}
          </span>
          <span className="flex flex-none items-center gap-1.5">
            <span className={`size-1.5 rounded-full ${status.dot}`} aria-hidden="true" />
            <span className={`text-[11.5px] font-medium ${status.text}`}>{status.label}</span>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted">
          <span className="flex items-center gap-1.5">
            {assignee ? (
              <>
                <UserAvatar
                  name={`${assignee.firstName} ${assignee.lastName}`}
                  src={assignee.avatarUrl}
                  size="sm"
                  userId={assignee.id}
                />
                {assignee.firstName} {assignee.lastName}
              </>
            ) : (
              <>
                <User className="w-3 h-3" aria-hidden="true" />
                Unassigned
              </>
            )}
          </span>
          {reference.dueDate && (
            <span className="flex items-center gap-1">
              <Calendar className="w-3 h-3" aria-hidden="true" />
              due {formatDate(reference.dueDate)}
            </span>
          )}
        </div>

        {descSnippet && <p className="line-clamp-2 text-[12px] text-ink/80">{descSnippet}</p>}
      </button>
    )
  }

  return (
    <button
      type="button"
      onClick={() => navigate(`/docs/${reference.id}`)}
      className="mt-1 w-full text-left flex items-center gap-2 px-3 py-2 rounded-md border border-border bg-white hover:bg-surface text-[12px]"
    >
      <FileText className="w-3.5 h-3.5" aria-hidden="true" />
      <span className="flex-1 truncate">{reference.title}</span>
      <span className="text-muted text-[11px]">
        {reference.lastEditedBy ? `${reference.lastEditedBy.firstName} · ` : ''}
        {timeAgo(reference.lastEditedAt)}
      </span>
    </button>
  )
}

function stripHtml(html: string): string {
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1_048_576) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1_048_576).toFixed(1)} MB`
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime()
  const min = Math.floor(diff / 60_000)
  if (min < 1) return 'just now'
  if (min < 60) return `${min}m ago`
  const h = Math.floor(min / 60)
  if (h < 24) return `${h}h ago`
  return `${Math.floor(h / 24)}d ago`
}
