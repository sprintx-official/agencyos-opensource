export interface RepositoryContextPlanInput {
  projectIds: string[]
  prompt: string
  referenceContext?: string
  actorUserId: string
  agent: 'GHAZI'
}

export interface RepositorySnapshotRequest {
  mappingId: string
  projectId: string
  repositoryId: string
  installationId: string
  fullName: string
  requestedRef: string
  refKind: 'default' | 'branch' | 'tag' | 'commit' | 'pull_request'
  includeParent?: boolean
}

export interface RepositoryContextPlan {
  mode: 'none' | 'metadata' | 'source'
  toolSelection?: { projectIds: string[]; userRequest: string }
  requests: RepositorySnapshotRequest[]
  notices: string[]
  failures?: RepositoryContextFailure[]
  allowSourceSnippet: boolean
  actorUserId: string
  agent: 'GHAZI'
}

interface RepositoryContextFailure {
  fullName?: string
  requestedRef?: string
  code: string
}

export async function planRepositoryContext(
  input: RepositoryContextPlanInput,
): Promise<RepositoryContextPlan> {
  return {
    mode: 'none',
    toolSelection: { projectIds: [...input.projectIds], userRequest: input.prompt },
    requests: [],
    notices: [],
    failures: [],
    allowSourceSnippet: false,
    actorUserId: input.actorUserId,
    agent: input.agent,
  }
}

export function repositoryPlanningFailurePlan(
  input: RepositoryContextPlanInput,
): RepositoryContextPlan {
  return {
    mode: 'none',
    toolSelection: { projectIds: [...input.projectIds], userRequest: input.prompt },
    requests: [],
    notices: ['Repository tools are currently unavailable.'],
    failures: [{ code: 'REPOSITORY_PLANNING_FAILED' }],
    allowSourceSnippet: false,
    actorUserId: input.actorUserId,
    agent: input.agent,
  }
}
