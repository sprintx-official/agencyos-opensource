import { beforeEach, describe, expect, it, vi } from 'vitest'

const createInstallationToken = vi.hoisted(() => vi.fn())
const githubRequest = vi.hoisted(() => vi.fn())
vi.mock('./github-api.client', () => ({ createInstallationToken, githubRequest }))

import { resolveRepositoryRef } from './github-ref.service'
import type { RepositorySnapshotRequest } from './repository-context-plan'

const request: RepositorySnapshotRequest = {
  mappingId: 'mapping-1',
  projectId: 'project-1',
  repositoryId: '99',
  installationId: '42',
  fullName: 'acme/api',
  requestedRef: 'feature/new-auth',
  refKind: 'branch',
}

beforeEach(() => {
  vi.clearAllMocks()
  createInstallationToken.mockResolvedValue({ token: 'installation-secret' })
})

describe('GitHub ref resolution', () => {
  it('resolves slash branches to immutable commit SHAs', async () => {
    const sha = 'a'.repeat(40)
    githubRequest.mockResolvedValue({ sha })
    await expect(resolveRepositoryRef(request)).resolves.toMatchObject({
      commitSha: sha,
      archiveRef: sha,
    })
    expect(githubRequest).toHaveBeenCalledWith('/repos/acme/api/commits/feature%2Fnew-auth', {
      token: 'installation-secret',
    })
  })

  it('resolves pull request head and base SHAs', async () => {
    githubRequest.mockResolvedValue({
      head: { sha: 'b'.repeat(40) },
      base: { sha: 'c'.repeat(40) },
    })
    await expect(
      resolveRepositoryRef({ ...request, requestedRef: '123', refKind: 'pull_request' }),
    ).resolves.toMatchObject({
      commitSha: 'b'.repeat(40),
      baseCommitSha: 'c'.repeat(40),
    })
  })

  it('resolves the first parent for an explicit commit comparison', async () => {
    githubRequest.mockResolvedValue({
      sha: 'd'.repeat(40),
      parents: [{ sha: 'e'.repeat(40) }],
    })
    await expect(
      resolveRepositoryRef({
        ...request,
        requestedRef: 'd'.repeat(40),
        refKind: 'commit',
        includeParent: true,
      }),
    ).resolves.toMatchObject({
      commitSha: 'd'.repeat(40),
      baseCommitSha: 'e'.repeat(40),
    })
  })

  it('maps not found without exposing token material', async () => {
    githubRequest.mockRejectedValue({ status: 404, requestId: 'request-1' })
    const error = await resolveRepositoryRef(request).catch((value) => value)
    expect(error).toMatchObject({ code: 'REF_NOT_FOUND', requestId: 'request-1' })
    expect(String(error)).not.toContain('installation-secret')
  })
})
