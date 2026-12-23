import type { GhaziAgentErrorCode } from './agent/ghazi-agent'
import {
  planRepositoryContext,
  repositoryPlanningFailurePlan,
  type RepositoryContextPlan,
  type RepositoryContextPlanInput,
} from '../github/repository-context-plan'

export async function planGhaziRepositoryContext(params: {
  projectId: string
  prompt: string
  referenceContext: string
  actorUserId: string
}): Promise<RepositoryContextPlan> {
  const input: RepositoryContextPlanInput = {
    projectIds: [params.projectId],
    prompt: params.prompt,
    referenceContext: params.referenceContext,
    actorUserId: params.actorUserId,
    agent: 'GHAZI',
  }
  return planRepositoryContext(input).catch(() => repositoryPlanningFailurePlan(input))
}

export function sourceValidationFailureText(
  mode: RepositoryContextPlan['mode'],
  error: { message: string; code?: GhaziAgentErrorCode },
): string | null {
  if (mode !== 'source') return null
  if (error.code === 'REPOSITORY_CONTEXT_UNAVAILABLE') return error.message
  if (error.code === 'MCP_TRANSIENT') {
    return 'Code validation could not run because AgencyOS data tools remained unavailable after retrying. No issues were classified as resolved or unresolved.'
  }
  if (error.code === 'MCP_FAILED') {
    return 'Code validation could not run because an AgencyOS data tool failed. No issues were classified as resolved or unresolved.'
  }
  return 'Code validation could not complete safely. No issues were classified as resolved or unresolved.'
}

export function ghaziReplyFailureText(
  mode: RepositoryContextPlan['mode'],
  error: { message: string; code?: GhaziAgentErrorCode },
): string {
  const validationFailure = sourceValidationFailureText(mode, error)
  if (validationFailure) return validationFailure
  if (error.code === 'MCP_TRANSIENT') {
    return "I couldn't finish that request because project data is temporarily unavailable. Please try again."
  }
  return "I couldn't finish that request right now. Please try again."
}
