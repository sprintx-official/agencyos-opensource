import { createInstallationToken, githubRequest } from './github-api.client'
import type { RepositorySnapshotRequest } from './repository-context-plan'

export interface ResolvedRepositoryRef extends RepositorySnapshotRequest {
  commitSha: string
  archiveRef: string
  baseCommitSha?: string
}

export class GitHubSnapshotError extends Error {
  constructor(
    readonly code:
      | 'REF_NOT_FOUND'
      | 'GITHUB_ACCESS_LOST'
      | 'GITHUB_RATE_LIMITED'
      | 'SNAPSHOT_TIMEOUT'
      | 'SNAPSHOT_TOO_LARGE'
      | 'CORRUPT_ARCHIVE'
      | 'UNSAFE_ARCHIVE'
      | 'GITHUB_UNAVAILABLE',
    readonly repository: string,
    readonly requestId?: string,
  ) {
    super(`${code}: ${repository}`)
  }
}

export async function resolveRepositoryRef(
  request: RepositorySnapshotRequest,
): Promise<ResolvedRepositoryRef> {
  const token = (await createInstallationToken(request.installationId, request.repositoryId)).token
  try {
    if (request.refKind === 'pull_request') {
      const pullRequest = await githubRequest<{
        head: { sha: string }
        base: { sha: string }
      }>(`/repos/${request.fullName}/pulls/${request.requestedRef}`, { token })
      requireSha(pullRequest.head.sha, request.fullName)
      requireSha(pullRequest.base.sha, request.fullName)
      return {
        ...request,
        commitSha: pullRequest.head.sha,
        archiveRef: pullRequest.head.sha,
        baseCommitSha: pullRequest.base.sha,
      }
    }

    const commit = await githubRequest<{ sha: string; parents?: Array<{ sha: string }> }>(
      `/repos/${request.fullName}/commits/${encodeURIComponent(request.requestedRef)}`,
      { token },
    )
    requireSha(commit.sha, request.fullName)
    const parentSha = request.includeParent ? commit.parents?.[0]?.sha : undefined
    if (parentSha) requireSha(parentSha, request.fullName)
    return {
      ...request,
      commitSha: commit.sha,
      archiveRef: commit.sha,
      ...(parentSha ? { baseCommitSha: parentSha } : {}),
    }
  } catch (error) {
    throw normalizeSnapshotError(error, request.fullName)
  }
}

export function normalizeSnapshotError(error: unknown, repository: string): GitHubSnapshotError {
  if (error instanceof GitHubSnapshotError) return error
  const status = (error as { status?: number }).status
  const requestId = (error as { requestId?: string }).requestId
  if (status === 404) return new GitHubSnapshotError('REF_NOT_FOUND', repository, requestId)
  if (status === 403) return new GitHubSnapshotError('GITHUB_ACCESS_LOST', repository, requestId)
  if (status === 429) return new GitHubSnapshotError('GITHUB_RATE_LIMITED', repository, requestId)
  return new GitHubSnapshotError('GITHUB_UNAVAILABLE', repository, requestId)
}

function requireSha(sha: string, repository: string) {
  if (!/^[0-9a-f]{40}$/i.test(sha)) {
    throw new GitHubSnapshotError('GITHUB_UNAVAILABLE', repository)
  }
}
