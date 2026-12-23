import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

const prisma = vi.hoisted(() => ({
  projectRepository: { update: vi.fn(), updateMany: vi.fn() },
  githubRepositoryAccessAudit: { create: vi.fn() },
}))
const downloadRepositoryArchive = vi.hoisted(() => vi.fn())
const extractRepositoryArchive = vi.hoisted(() => vi.fn())
const resolveRepositoryRef = vi.hoisted(() => vi.fn())

vi.mock('../../shared/lib/prisma', () => ({ prisma }))
vi.mock('./github-archive-download', () => ({ downloadRepositoryArchive }))
vi.mock('./github-archive-extract', () => ({ extractRepositoryArchive }))
vi.mock('./github-ref.service', () => ({ resolveRepositoryRef }))

import { stageRepositoryContexts } from './github-context.service'
import type { RepositoryContextPlan } from './repository-context-plan'

const workspaces: string[] = []

beforeEach(() => {
  vi.clearAllMocks()
  downloadRepositoryArchive.mockResolvedValue(Buffer.from('archive'))
  extractRepositoryArchive.mockResolvedValue(undefined)
  prisma.projectRepository.update.mockResolvedValue({})
  prisma.githubRepositoryAccessAudit.create.mockResolvedValue({})
})

afterEach(async () => {
  await Promise.all(workspaces.splice(0).map((workspace) => rm(workspace, { recursive: true })))
})

describe('repository source staging', () => {
  it('reuses an immutable snapshot when a later selected ref resolves to the same commit', async () => {
    const sha = 'a'.repeat(40)
    const workspace = await createWorkspace()
    resolveRepositoryRef.mockResolvedValue({ ...request('main'), commitSha: sha, archiveRef: sha })
    const first = await stageRepositoryContexts(workspace, sourcePlan('main'))
    resolveRepositoryRef.mockResolvedValue({
      ...request('feature'),
      commitSha: sha,
      archiveRef: sha,
    })
    const second = await stageRepositoryContexts(workspace, sourcePlan('feature'), first)
    expect(second).toHaveLength(1)
    expect(second[0]).toMatchObject({
      requestedRef: 'feature',
      commitSha: sha,
      localPath: first[0].localPath,
    })
    expect(downloadRepositoryArchive).toHaveBeenCalledTimes(1)
  })

  it('reuses the head and prepares its parent when comparison is requested later', async () => {
    const sha = 'a'.repeat(40)
    const parent = 'b'.repeat(40)
    const workspace = await createWorkspace()
    resolveRepositoryRef.mockResolvedValue({ ...request('main'), commitSha: sha, archiveRef: sha })
    const first = await stageRepositoryContexts(workspace, sourcePlan('main'))
    resolveRepositoryRef.mockResolvedValue({
      ...request('main'),
      commitSha: sha,
      archiveRef: sha,
      baseCommitSha: parent,
    })
    const second = await stageRepositoryContexts(workspace, sourcePlan('main'), first)
    expect(second).toHaveLength(2)
    expect(second).toEqual(expect.arrayContaining([expect.objectContaining({ commitSha: parent })]))
    expect(downloadRepositoryArchive).toHaveBeenCalledTimes(2)
  })

  it('stages a requested commit and its first parent for comparison', async () => {
    const commitSha = 'a'.repeat(40)
    const parentSha = 'b'.repeat(40)
    resolveRepositoryRef.mockResolvedValue({
      ...request(commitSha),
      commitSha,
      archiveRef: commitSha,
      baseCommitSha: parentSha,
    })
    const plan = sourcePlan(commitSha)
    const workspace = await createWorkspace()

    const contexts = await stageRepositoryContexts(workspace, plan)

    expect(downloadRepositoryArchive).toHaveBeenCalledTimes(2)
    expect(contexts).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ requestedRef: commitSha, commitSha }),
        expect.objectContaining({
          requestedRef: `commit ${commitSha} parent`,
          commitSha: parentSha,
        }),
      ]),
    )
    const requested = contexts.find((context) => context.commitSha === commitSha)
    expect(requested?.archivePath).toContain('repository-archives')
    await expect(readFile(requested!.archivePath!, 'utf8')).resolves.toBe('archive')
    expect((await stat(requested!.archivePath!)).mode & 0o777).toBe(0o400)
    expect(prisma.githubRepositoryAccessAudit.create).not.toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ archivePath: expect.anything() }),
      }),
    )
  })

  it('keeps the requested commit when its parent snapshot is unavailable', async () => {
    const commitSha = 'a'.repeat(40)
    const parentSha = 'b'.repeat(40)
    resolveRepositoryRef.mockResolvedValue({
      ...request(commitSha),
      commitSha,
      archiveRef: commitSha,
      baseCommitSha: parentSha,
    })
    downloadRepositoryArchive
      .mockResolvedValueOnce(Buffer.from('commit'))
      .mockRejectedValueOnce(new Error('parent unavailable'))
    const plan = sourcePlan(commitSha)
    const workspace = await createWorkspace()

    const contexts = await stageRepositoryContexts(workspace, plan)

    expect(contexts).toEqual([expect.objectContaining({ requestedRef: commitSha, commitSha })])
    expect(plan.notices).toContain(
      `The parent snapshot for acme/api commit ${commitSha} was unavailable.`,
    )
  })

  it('records a structured failure when the requested snapshot is unavailable', async () => {
    const commitSha = 'a'.repeat(40)
    resolveRepositoryRef.mockRejectedValue(
      Object.assign(new Error('timed out'), { code: 'SNAPSHOT_TIMEOUT' }),
    )
    const plan = sourcePlan(commitSha)
    const workspace = await createWorkspace()

    await expect(stageRepositoryContexts(workspace, plan)).resolves.toEqual([])

    expect(plan.failures).toEqual([
      {
        fullName: 'acme/api',
        requestedRef: commitSha,
        code: 'SNAPSHOT_TIMEOUT',
      },
    ])
    expect(prisma.githubRepositoryAccessAudit.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        outcome: 'FAILED',
        errorCategory: 'SNAPSHOT_TIMEOUT',
      }),
    })
  })
})

function request(commitSha: string) {
  return {
    mappingId: 'mapping-1',
    projectId: 'project-1',
    repositoryId: '99',
    installationId: '42',
    fullName: 'acme/api',
    requestedRef: commitSha,
    refKind: 'commit' as const,
    includeParent: true,
  }
}

function sourcePlan(commitSha: string): RepositoryContextPlan {
  return {
    mode: 'source',
    requests: [request(commitSha)],
    notices: [],
    allowSourceSnippet: false,
    actorUserId: 'user-1',
    agent: 'GHAZI',
  }
}

async function createWorkspace() {
  const workspace = await mkdtemp(path.join(tmpdir(), 'github-context-test-'))
  workspaces.push(workspace)
  return workspace
}
