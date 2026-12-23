import type { RepositoryContextPlan } from './repository-context-plan'

export function isRepositorySourceRestricted(plan?: RepositoryContextPlan): boolean {
  return plan?.mode === 'source'
}

export function repositoryContextUnavailableMessage(plan?: RepositoryContextPlan): string {
  const codes = [...new Set((plan?.failures ?? []).map((failure) => failure.code))]
  if (codes.includes('NO_ACTIVE_REPOSITORY') || !plan) {
    return 'Code validation could not run because no active repository is connected to this project. No issues were classified as resolved or unresolved.'
  }
  if (codes.includes('AMBIGUOUS_REPOSITORY')) {
    return 'Code validation could not run because the repository selection is ambiguous. Name the repository and try again. No issues were classified as resolved or unresolved.'
  }
  if (codes.includes('REPOSITORY_PLANNING_FAILED')) {
    return 'Code validation could not run because repository access could not be prepared. No issues were classified as resolved or unresolved.'
  }
  const category = codes.length > 0 ? ` (${codes.join(', ')})` : ''
  return `Code validation could not run because the repository snapshot could not be prepared${category}. No issues were classified as resolved or unresolved.`
}
