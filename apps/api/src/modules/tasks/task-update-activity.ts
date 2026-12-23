import type { ActivityAction } from '@prisma/client'

interface TaskSnapshot {
  [key: string]: unknown
  assignedToId?: string | null
}

interface UpdatedTaskSnapshot extends TaskSnapshot {
  assignedTo?: { firstName?: string | null; lastName?: string | null } | null
  project?: { name?: string | null } | null
  account?: { name?: string | null } | null
  deliverable?: { name?: string | null } | null
}

interface TaskUpdateActivity {
  action: ActivityAction
  description: string
  metadata: { field: string; from?: string | null; to?: string | null }
}

interface BuildTaskUpdateActivitiesInput {
  body: Record<string, unknown>
  existing: TaskSnapshot
  updated: UpdatedTaskSnapshot
  includeStatusChange: boolean
}

export function buildTaskUpdateActivities({
  body,
  existing,
  updated,
  includeStatusChange,
}: BuildTaskUpdateActivitiesInput): TaskUpdateActivity[] {
  const activities: TaskUpdateActivity[] = []
  const add = (field: string, description: string, action: ActivityAction = 'UPDATED') => {
    activities.push({ action, description, metadata: { field } })
  }

  if (changed('title', body, existing)) add('title', `Renamed task to "${body.title}"`)
  addContentActivity(activities, body, existing, 'description', 'description')
  if (includeStatusChange) {
    activities.push({
      action: 'UPDATED',
      description: `Changed status to ${humanize(body.status)}`,
      metadata: {
        field: 'status',
        from: typeof existing.status === 'string' ? existing.status : null,
        to: typeof body.status === 'string' ? body.status : null,
      },
    })
  }
  if (changed('priority', body, existing)) {
    add('priority', `Changed priority to ${humanize(body.priority)}`)
  }
  if (changed('type', body, existing)) {
    add('type', `Changed task type to ${humanize(body.type)}`)
  }
  if (changed('assignedToId', body, existing)) {
    const assignee = personName(updated.assignedTo)
    activities.push({
      action: 'ASSIGNED',
      description: assignee ? `Reassigned task to ${assignee}` : 'Unassigned task',
      metadata: {
        field: 'assignedToId',
        from: typeof existing.assignedToId === 'string' ? existing.assignedToId : null,
        to: typeof body.assignedToId === 'string' ? body.assignedToId : null,
      },
    })
  }
  addRelationActivity(activities, body, existing, updated, 'accountId', 'account')
  addRelationActivity(activities, body, existing, updated, 'projectId', 'project')
  addRelationActivity(activities, body, existing, updated, 'deliverableId', 'deliverable')
  addDateActivity(activities, body, existing, 'startDate', 'start date')
  addDateActivity(activities, body, existing, 'dueDate', 'due date')
  if (changed('timeEstimate', body, existing)) {
    const value = body.timeEstimate
    add('timeEstimate', value == null ? 'Cleared estimate' : `Changed estimate to ${value}h`)
  }
  if (changed('isRecurring', body, existing)) {
    add('isRecurring', body.isRecurring ? 'Enabled recurring task' : 'Disabled recurring task')
  }
  if (changed('recurringInterval', body, existing)) {
    const value = body.recurringInterval
    add(
      'recurringInterval',
      value ? `Changed recurrence to ${humanize(value)}` : 'Cleared recurrence schedule',
    )
  }
  addContentActivity(activities, body, existing, 'releaseNotes', 'release notes')
  addLinkActivity(activities, body, existing, 'demoRecordingUrl', 'demo recording')
  addContentActivity(activities, body, existing, 'stepsToReproduce', 'steps to reproduce')
  addLinkActivity(activities, body, existing, 'reproduceEvidenceUrl', 'reproduction evidence')
  addContentActivity(activities, body, existing, 'rootCause', 'root cause')
  addContentActivity(activities, body, existing, 'howItIsFixed', 'fix details')
  addLinkActivity(activities, body, existing, 'fixedEvidenceUrl', 'fixed evidence')

  return activities
}

function addContentActivity(
  activities: TaskUpdateActivity[],
  body: Record<string, unknown>,
  existing: TaskSnapshot,
  field: string,
  label: string,
) {
  if (!changed(field, body, existing)) return
  activities.push({
    action: 'UPDATED',
    description: body[field] ? `Updated ${label}` : `Cleared ${label}`,
    metadata: { field },
  })
}

function addLinkActivity(
  activities: TaskUpdateActivity[],
  body: Record<string, unknown>,
  existing: TaskSnapshot,
  field: string,
  label: string,
) {
  if (!changed(field, body, existing)) return
  const hadValue = Boolean(existing[field])
  const hasValue = Boolean(body[field])
  const verb = !hasValue ? 'Removed' : hadValue ? 'Updated' : 'Added'
  activities.push({ action: 'UPDATED', description: `${verb} ${label}`, metadata: { field } })
}

function addDateActivity(
  activities: TaskUpdateActivity[],
  body: Record<string, unknown>,
  existing: TaskSnapshot,
  field: string,
  label: string,
) {
  if (!changed(field, body, existing)) return
  const value = body[field]
  activities.push({
    action: 'UPDATED',
    description: value ? `Set ${label} to ${formatDate(value)}` : `Cleared ${label}`,
    metadata: { field, from: dateKey(existing[field]), to: dateKey(value) },
  })
}

function addRelationActivity(
  activities: TaskUpdateActivity[],
  body: Record<string, unknown>,
  existing: TaskSnapshot,
  updated: UpdatedTaskSnapshot,
  field: 'accountId' | 'projectId' | 'deliverableId',
  relation: 'account' | 'project' | 'deliverable',
) {
  if (!changed(field, body, existing)) return
  const name = updated[relation]?.name
  activities.push({
    action: 'UPDATED',
    description: name ? `Changed ${relation} to ${name}` : `Cleared ${relation}`,
    metadata: { field },
  })
}

function changed(field: string, body: Record<string, unknown>, existing: TaskSnapshot) {
  if (!(field in body)) return false
  if (field === 'startDate' || field === 'dueDate') {
    return dateKey(body[field]) !== dateKey(existing[field])
  }
  return normalize(body[field]) !== normalize(existing[field])
}

function normalize(value: unknown) {
  return value === '' || value === undefined ? null : value
}

function dateKey(value: unknown) {
  if (!value) return null
  const date = value instanceof Date ? value : new Date(String(value))
  return Number.isNaN(date.getTime()) ? String(value) : date.toISOString().slice(0, 10)
}

function formatDate(value: unknown) {
  const date = value instanceof Date ? value : new Date(String(value))
  return new Intl.DateTimeFormat('en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date)
}

function humanize(value: unknown) {
  return String(value ?? '')
    .toLowerCase()
    .replaceAll('_', ' ')
    .replace(/^./, (letter) => letter.toUpperCase())
}

function personName(user: UpdatedTaskSnapshot['assignedTo']) {
  return [user?.firstName, user?.lastName].filter(Boolean).join(' ') || null
}
