import { beforeEach, describe, expect, it, vi } from 'vitest'

const prisma = vi.hoisted(() => ({
  project: { findFirst: vi.fn() },
  projectRepository: { findMany: vi.fn(), findFirst: vi.fn() },
  githubRepositoryActivity: { findFirst: vi.fn() },
}))
const createInstallationToken = vi.hoisted(() => vi.fn())
const githubRequest = vi.hoisted(() => vi.fn())

vi.mock('../../../shared/lib/prisma', () => ({ prisma }))
vi.mock('../../github/github-api.client', () => ({ createInstallationToken, githubRequest }))
vi.mock('../mcp.audit', () => ({ writeAuditLog: vi.fn() }))

import { getProjectRepositoriesTool } from './get-project-repositories'
import { getRepositoryActivityTool } from './get-repository-activity'
import { getRepositoryCommitsTool } from './get-repository-commits'
import { getPullRequestTool } from './get-pull-request'
import { listPullRequestsTool } from './list-pull-requests'

const ownerContext = {
  patId: 'pat-1',
  userId: 'owner-1',
  role: 'OWNER',
  scopes: ['bd:read'],
}

beforeEach(() => {
  vi.clearAllMocks()
  process.env.GITHUB_INTEGRATION_ENABLED = 'true'
  createInstallationToken.mockResolvedValue({ token: 'installation-secret' })
})

describe('GitHub metadata MCP tools', () => {
  it('lists safe mapped repository metadata for an accessible project', async () => {
    prisma.project.findFirst.mockResolvedValue({ id: '11111111-1111-4111-8111-111111111111' })
    prisma.projectRepository.findMany.mockResolvedValue([
      {
        id: 'mapping-1',
        fullName: 'acme/api',
        visibility: 'private',
        configuredBranch: 'development',
        githubDefaultBranch: 'main',
        status: 'ACTIVE',
        lastCommitSha: 'a'.repeat(40),
      },
    ])
    const result = await getProjectRepositoriesTool.run(
      { projectId: '11111111-1111-4111-8111-111111111111' },
      ownerContext,
    )
    expect(result).toMatchObject({
      ok: true,
      data: {
        repositories: [{ fullName: 'acme/api', configuredBranch: 'development' }],
      },
    })
    expect(JSON.stringify(result)).not.toContain('installation')
  })

  it('returns PR metadata without patches, diffs, or source bodies', async () => {
    prisma.projectRepository.findFirst.mockResolvedValue({
      id: '22222222-2222-4222-8222-222222222222',
      fullName: 'acme/api',
      status: 'ACTIVE',
      githubInstallationId: '42',
      githubRepositoryId: '99',
    })
    githubRequest.mockResolvedValue({
      number: 12,
      title: 'Fix auth',
      state: 'open',
      body: 'Safe explanation',
      head: { ref: 'feature/auth', sha: 'a'.repeat(40) },
      base: { ref: 'main', sha: 'b'.repeat(40) },
      files: [{ filename: 'secret.ts', patch: 'private source' }],
      diff_url: 'https://example.test/diff',
      created_at: '2026-07-20T12:00:00Z',
      closed_at: '2026-07-21T12:00:00Z',
      merged_at: '2026-07-21T11:59:00Z',
      merge_commit_sha: 'c'.repeat(40),
    })
    const result = await getPullRequestTool.run(
      { mappingId: '22222222-2222-4222-8222-222222222222', number: 12 },
      ownerContext,
    )
    expect(result).toMatchObject({
      ok: true,
      data: {
        repository: 'acme/api',
        number: 12,
        title: 'Fix auth',
        mergedAt: '2026-07-21T11:59:00Z',
        mergeCommitSha: 'c'.repeat(40),
      },
    })
    expect(JSON.stringify(result)).not.toMatch(/private source|diff_url|files/)
  })

  it('lists branch-scoped commits with safe timestamps and parent metadata', async () => {
    prisma.projectRepository.findFirst.mockResolvedValue({
      id: '22222222-2222-4222-8222-222222222222',
      fullName: 'acme/api',
      status: 'ACTIVE',
      githubInstallationId: '42',
      githubRepositoryId: '99',
      configuredBranch: 'development',
    })
    githubRequest.mockResolvedValue([
      {
        sha: 'a'.repeat(40),
        html_url: 'https://github.test/acme/api/commit/a',
        commit: {
          message: 'Ship auth fix',
          author: { name: 'Sam', date: '2026-07-22T10:00:00Z' },
          committer: { name: 'Sam', date: '2026-07-22T10:01:00Z' },
        },
        author: { login: 'sam' },
        committer: { login: 'sam' },
        parents: [{ sha: 'b'.repeat(40) }],
        files: [{ filename: 'private.ts', patch: 'secret source' }],
      },
    ])

    const result = await getRepositoryCommitsTool.run(
      {
        mappingId: '22222222-2222-4222-8222-222222222222',
        ref: 'main',
        limit: 20,
      },
      ownerContext,
    )

    expect(githubRequest).toHaveBeenCalledWith(
      '/repos/acme/api/commits?sha=main&per_page=20&page=1',
      { token: 'installation-secret' },
    )
    expect(result).toMatchObject({
      ok: true,
      data: {
        repository: 'acme/api',
        ref: 'main',
        commits: [
          {
            sha: 'a'.repeat(40),
            author: { login: 'sam', name: 'Sam', date: '2026-07-22T10:00:00Z' },
            committer: { login: 'sam', name: 'Sam', date: '2026-07-22T10:01:00Z' },
            parents: ['b'.repeat(40)],
          },
        ],
      },
    })
    expect(JSON.stringify(result)).not.toMatch(/secret source|files|patch/)
  })

  it('lists pull requests filtered to a base branch with merge timestamps', async () => {
    prisma.projectRepository.findFirst.mockResolvedValue({
      id: '22222222-2222-4222-8222-222222222222',
      fullName: 'acme/api',
      status: 'ACTIVE',
      githubInstallationId: '42',
      githubRepositoryId: '99',
    })
    githubRequest.mockResolvedValue([
      {
        number: 401,
        title: 'Feature work',
        state: 'closed',
        draft: false,
        user: { login: 'sam' },
        head: { ref: 'feature/work', sha: 'a'.repeat(40) },
        base: { ref: 'main', sha: 'b'.repeat(40) },
        created_at: '2026-07-20T10:00:00Z',
        updated_at: '2026-07-21T10:00:00Z',
        closed_at: '2026-07-21T10:00:00Z',
        merged_at: '2026-07-21T09:59:00Z',
        merge_commit_sha: 'c'.repeat(40),
        html_url: 'https://github.test/acme/api/pull/401',
      },
    ])

    const result = await listPullRequestsTool.run(
      {
        mappingId: '22222222-2222-4222-8222-222222222222',
        state: 'closed',
        base: 'main',
        limit: 20,
      },
      ownerContext,
    )

    expect(githubRequest).toHaveBeenCalledWith(
      '/repos/acme/api/pulls?state=closed&base=main&sort=updated&direction=desc&per_page=20&page=1',
      { token: 'installation-secret' },
    )
    expect(result).toMatchObject({
      ok: true,
      data: {
        pullRequests: [{ number: 401, mergedAt: '2026-07-21T09:59:00Z' }],
      },
    })
  })

  it('returns recorded push activity for a mapped branch', async () => {
    prisma.projectRepository.findFirst.mockResolvedValue({
      id: '22222222-2222-4222-8222-222222222222',
      fullName: 'acme/api',
      status: 'ACTIVE',
      githubInstallationId: '42',
      githubRepositoryId: '99',
    })
    prisma.githubRepositoryActivity.findFirst.mockResolvedValue({
      ref: 'refs/heads/main',
      beforeSha: 'a'.repeat(40),
      afterSha: 'b'.repeat(40),
      pusherLogin: 'sam',
      pushedAt: new Date('2026-07-22T10:02:00Z'),
    })
    githubRequest.mockResolvedValue({ commit: { sha: 'b'.repeat(40) } })

    const result = await getRepositoryActivityTool.run(
      {
        mappingId: '22222222-2222-4222-8222-222222222222',
        ref: 'main',
      },
      ownerContext,
    )

    expect(githubRequest).toHaveBeenCalledWith('/repos/acme/api/branches/main', {
      token: 'installation-secret',
    })
    expect(prisma.githubRepositoryActivity.findFirst).toHaveBeenCalledWith({
      where: {
        githubRepositoryId: '99',
        ref: 'refs/heads/main',
        afterSha: 'b'.repeat(40),
      },
      orderBy: [{ pushedAt: 'desc' }, { deliveryId: 'desc' }],
      select: {
        ref: true,
        beforeSha: true,
        afterSha: true,
        pusherLogin: true,
        pushedAt: true,
      },
    })
    expect(result).toMatchObject({
      ok: true,
      data: {
        repository: 'acme/api',
        ref: 'refs/heads/main',
        activity: {
          recordedPushAt: '2026-07-22T10:02:00.000Z',
          source: 'webhook',
        },
      },
    })
  })

  it('does not report an older delayed push that is not the live branch head', async () => {
    prisma.projectRepository.findFirst.mockResolvedValue({
      id: '22222222-2222-4222-8222-222222222222',
      fullName: 'acme/api',
      status: 'ACTIVE',
      githubInstallationId: '42',
      githubRepositoryId: '99',
    })
    githubRequest.mockResolvedValue({ commit: { sha: 'c'.repeat(40) } })
    prisma.githubRepositoryActivity.findFirst.mockResolvedValue(null)

    const result = await getRepositoryActivityTool.run(
      {
        mappingId: '22222222-2222-4222-8222-222222222222',
        ref: 'main',
      },
      ownerContext,
    )

    expect(prisma.githubRepositoryActivity.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ afterSha: 'c'.repeat(40) }),
      }),
    )
    expect(result).toMatchObject({ ok: true, data: { activity: null } })
  })

  it('denies clients without revealing whether a project exists', async () => {
    const result = await getProjectRepositoriesTool.run(
      { projectId: '11111111-1111-4111-8111-111111111111' },
      { ...ownerContext, role: 'CLIENT' },
    )
    expect(result).toMatchObject({ ok: false, error: { code: 'not_found' } })
    expect(prisma.project.findFirst).not.toHaveBeenCalled()
  })
})
