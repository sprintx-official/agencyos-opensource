interface NamedEntity {
  id: string
  name: string
}

export interface MeetingProjectOption extends NamedEntity {
  accountId?: string | null
}

interface MeetingEntityContext {
  accountId?: string | null
  projectId?: string | null
  account?: NamedEntity | null
  project?: NamedEntity | null
}

interface SelectOption {
  value: string
  label: string
}

function dedupeOptions(options: SelectOption[]): SelectOption[] {
  const seen = new Set<string>()
  return options.filter((option) => {
    if (seen.has(option.value)) return false
    seen.add(option.value)
    return true
  })
}

export function getMeetingClientOptions(
  clients: NamedEntity[],
  meeting?: MeetingEntityContext | null,
): SelectOption[] {
  return dedupeOptions([
    { value: '', label: 'No client' },
    ...(meeting?.account ? [{ value: meeting.account.id, label: meeting.account.name }] : []),
    ...clients.map((client) => ({ value: client.id, label: client.name })),
  ])
}

export function getMeetingProjectOptions(
  projects: MeetingProjectOption[],
  meeting?: MeetingEntityContext | null,
): SelectOption[] {
  return dedupeOptions([
    { value: '', label: 'No project' },
    ...(meeting?.project ? [{ value: meeting.project.id, label: meeting.project.name }] : []),
    ...projects.map((project) => ({ value: project.id, label: project.name })),
  ])
}

export function getMeetingProjectPatch(
  projectId: string,
  projects: MeetingProjectOption[],
): { projectId: string; accountId?: string } {
  const project = projects.find((item) => item.id === projectId)
  return {
    projectId,
    ...(project?.accountId ? { accountId: project.accountId } : {}),
  }
}

export function getMeetingClientPatch(
  accountId: string,
  projectId: string,
  projects: MeetingProjectOption[],
): { accountId: string; projectId?: string } {
  const project = projects.find((item) => item.id === projectId)
  const shouldClearProject = Boolean(
    project?.accountId && accountId && project.accountId !== accountId,
  )
  return {
    accountId,
    ...(shouldClearProject ? { projectId: '' } : {}),
  }
}
