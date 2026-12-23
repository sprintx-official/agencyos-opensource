import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { prepareFinalAnswer } from './final-answer'
import { createRepositoryToolHandler } from './repository-tool-defs'
import { REPOSITORY_EVIDENCE_MISSING_MESSAGE } from '../../github/repository-output-policy'
import type { PreparedRepositoryContext } from '../../github/github-context.service'

const mocks = vi.hoisted(() => ({
  verify: vi.fn(),
  mapping: vi.fn(),
  stage: vi.fn(),
  list: vi.fn(),
}))
vi.mock('../../personal-access-tokens/pat.service', () => ({ verifyPat: mocks.verify }))
vi.mock('../../mcp/tools/get-project-repositories', () => ({
  getProjectRepositoriesTool: {
    name: 'get_project_repositories',
    description: 'List mapped repositories',
    inputSchema: { type: 'object' },
    run: mocks.list,
  },
}))
vi.mock('../../mcp/tools/github-tool-helpers', () => ({ accessibleGitHubMapping: mocks.mapping }))
vi.mock('../../github/github-context.service', () => ({ stageRepositoryContexts: mocks.stage }))
vi.mock('../../mcp/mcp.audit', () => ({ writeAuditLog: vi.fn() }))

import { planRepositoryContext } from '../../github/repository-context-plan'
import { createRepositoryAccessHandler } from './repository-access'

const mappingId = '11111111-1111-4111-8111-111111111111'
const projectId = '22222222-2222-4222-8222-222222222222'
const userRequest = 'Please inspect the repository implementation on main'
const mapping = {
  id: mappingId,
  projectId,
  fullName: 'acme/agencyos',
  status: 'ACTIVE',
  githubRepositoryId: 'repo-1',
  githubInstallationId: 'install-1',
  configuredBranch: 'main',
}

async function setup(request = userRequest) {
  const plan = await planRepositoryContext({
    projectIds: [projectId],
    prompt: request,
    actorUserId: 'member-1',
    agent: 'GHAZI',
  })
  const repositories: PreparedRepositoryContext[] = []
  const handle = createRepositoryAccessHandler({
    plan,
    repositories,
    workspace: '/tmp/test',
    patToken: 'pat',
  })
  return { plan, repositories, handle }
}

function sourceArgs(excerpt = userRequest) {
  return { mappingId, userRequest: excerpt, ref: 'main', refKind: 'branch' }
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.stubEnv('GITHUB_INTEGRATION_ENABLED', 'true')
  mocks.verify.mockResolvedValue({
    pat: { id: 'pat-1', scopes: ['bd:read'] },
    user: { id: 'member-1', role: 'ADMIN' },
  })
  mocks.mapping.mockResolvedValue(mapping)
  mocks.list.mockResolvedValue({
    ok: true,
    data: { repositories: [{ fullName: 'acme/agencyos' }] },
  })
  mocks.stage.mockResolvedValue([
    {
      mappingId,
      projectId,
      fullName: 'acme/agencyos',
      requestedRef: 'main',
      commitSha: 'a'.repeat(40),
      localPath: '/tmp/test/repositories/one',
    },
  ])
})

afterEach(() => vi.unstubAllEnvs())

describe('repository access selected by tools', () => {
  it('rejects repository instructions absent from the current user message', async () => {
    const { handle, plan } = await setup('Give me a project update')
    const result = await handle({
      namespace: 'repository_access',
      tool: 'load_source',
      arguments: sourceArgs(),
    })
    expect(result.success).toBe(false)
    expect(result.contentItems[0].text).toContain('EXPLICIT_REQUEST_REQUIRED')
    expect(plan.mode).toBe('none')
    expect(mocks.stage).not.toHaveBeenCalled()
    expect(mocks.verify).not.toHaveBeenCalled()
  })

  it('lists metadata without loading source or enforcing source citations', async () => {
    const request = 'do we have git repo link ?'
    const { handle, plan } = await setup(request)
    const result = await handle({
      namespace: 'repository_access',
      tool: 'get_project_repositories',
      arguments: { projectId, userRequest: request },
    })
    expect(result.success).toBe(true)
    expect(result.contentItems[0].text).toContain('acme/agencyos')
    expect(plan.mode).toBe('metadata')
    expect(mocks.stage).not.toHaveBeenCalled()
  })

  it('loads source at a selected ref and activates evidence enforcement', async () => {
    const { handle, plan, repositories } = await setup()
    const result = await handle({
      namespace: 'repository_access',
      tool: 'load_source',
      arguments: sourceArgs(),
    })
    expect(result.success).toBe(true)
    expect(plan.mode).toBe('source')
    expect(repositories).toHaveLength(1)
    expect(plan.requests[0]).toMatchObject({ mappingId, requestedRef: 'main', refKind: 'branch' })
    expect(result.contentItems[0].text).toContain('a'.repeat(40))
    expect(result.contentItems[0].text).not.toContain('/tmp/test')
  })

  it('denies mappings outside the bound project', async () => {
    mocks.mapping.mockResolvedValue({ ...mapping, projectId: 'other-project' })
    const { handle } = await setup()
    const result = await handle({
      namespace: 'repository_access',
      tool: 'load_source',
      arguments: sourceArgs(),
    })
    expect(result.success).toBe(false)
    expect(mocks.stage).not.toHaveBeenCalled()
  })

  it('denies revoked or under-scoped tokens', async () => {
    const { handle } = await setup()
    mocks.verify.mockResolvedValue(null)
    expect(
      (
        await handle({
          namespace: 'repository_access',
          tool: 'load_source',
          arguments: sourceArgs(),
        })
      ).success,
    ).toBe(false)
    expect(mocks.stage).not.toHaveBeenCalled()
  })

  it('keeps source evidence enforcement after preparation fails', async () => {
    mocks.stage.mockRejectedValue(new Error('archive unavailable'))
    const { handle, plan } = await setup()
    const result = await handle({
      namespace: 'repository_access',
      tool: 'load_source',
      arguments: sourceArgs(),
    })
    expect(result.success).toBe(false)
    expect(plan.mode).toBe('source')
    expect(plan.failures).toContainEqual({ code: 'SOURCE_UNAVAILABLE' })
  })
  it('cannot downgrade a source validation into an unchecked metadata reply', async () => {
    const { handle, plan } = await setup()
    await handle({ namespace: 'repository_access', tool: 'load_source', arguments: sourceArgs() })
    await handle({
      namespace: 'repository_access',
      tool: 'get_project_repositories',
      arguments: { projectId, userRequest },
    })
    expect(plan.mode).toBe('source')
  })

  it('deduplicates source loads and bounds the number of refs', async () => {
    const { handle } = await setup()
    await handle({ namespace: 'repository_access', tool: 'load_source', arguments: sourceArgs() })
    await handle({ namespace: 'repository_access', tool: 'load_source', arguments: sourceArgs() })
    expect(mocks.stage).toHaveBeenCalledTimes(1)
    await handle({
      namespace: 'repository_access',
      tool: 'load_source',
      arguments: { ...sourceArgs(), ref: 'next' },
    })
    const third = await handle({
      namespace: 'repository_access',
      tool: 'load_source',
      arguments: { ...sourceArgs(), ref: 'third' },
    })
    expect(third.success).toBe(false)
    expect(third.contentItems[0].text).toContain('REF_LIMIT')
    expect(mocks.stage).toHaveBeenCalledTimes(2)
  })

  it.each(['tag', 'commit', 'pull_request'] as const)(
    'uses the tool-selected %s without prompt keyword inference',
    async (refKind) => {
      const { handle, plan } = await setup()
      await handle({
        namespace: 'repository_access',
        tool: 'load_source',
        arguments: {
          ...sourceArgs(),
          ref: refKind === 'pull_request' ? '42' : 'abc1234',
          refKind,
          includeParent: true,
        },
      })
      expect(plan.requests[0]).toMatchObject({ refKind, includeParent: true })
    },
  )

  it('rejects unverified code claims and accepts a real line citation after lazy loading', async () => {
    const workspace = await mkdtemp(path.join(tmpdir(), 'lazy-repository-evidence-'))
    try {
      await writeFile(path.join(workspace, 'session.ts'), 'export const rotated = true\n')
      mocks.stage.mockResolvedValue([
        {
          mappingId,
          projectId,
          fullName: 'acme/agencyos',
          requestedRef: 'main',
          commitSha: 'a'.repeat(40),
          localPath: workspace,
        },
      ])
      const { handle, plan, repositories } = await setup()
      const read = createRepositoryToolHandler(repositories)
      await handle({ namespace: 'repository_access', tool: 'load_source', arguments: sourceArgs() })
      expect(
        (
          await read({
            namespace: 'repository',
            tool: 'read_file',
            arguments: {
              repository: 'acme/agencyos',
              commitSha: 'a'.repeat(40),
              path: 'session.ts',
            },
          })
        ).contentItems[0].text,
      ).toContain('rotated')
      const input = { repositories, repositoryPlan: plan }
      expect(await prepareFinalAnswer({ ...input, finalText: 'The issue is fixed.' })).toBe(
        REPOSITORY_EVIDENCE_MISSING_MESSAGE,
      )
      const claim = `Rotation is enabled: acme/agencyos main ${'a'.repeat(40)} session.ts:1`
      expect(await prepareFinalAnswer({ ...input, finalText: claim })).toBe(claim)
    } finally {
      await rm(workspace, { recursive: true, force: true })
    }
  })
  it('can select source without exposing any snapshot to the planning process', async () => {
    const { plan, repositories } = await setup()
    const handle = createRepositoryAccessHandler({
      plan,
      repositories,
      workspace: '/tmp/test',
      patToken: 'pat',
      deferSource: true,
    })
    const result = await handle({
      namespace: 'repository_access',
      tool: 'load_source',
      arguments: sourceArgs(),
    })
    expect(result.success).toBe(true)
    expect(plan.mode).toBe('source')
    expect(plan.requests).toHaveLength(1)
    expect(repositories).toEqual([])
    expect(mocks.stage).not.toHaveBeenCalled()
    expect(result.contentItems[0].text).toContain('pending')
  })
  it('reuses refs selected in the planning phase without consuming the ref budget again', async () => {
    const { handle, plan, repositories } = await setup()
    plan.requests.push(
      {
        mappingId,
        projectId,
        repositoryId: 'repo-1',
        installationId: 'install-1',
        fullName: 'acme/agencyos',
        requestedRef: 'main',
        refKind: 'branch',
      },
      {
        mappingId,
        projectId,
        repositoryId: 'repo-1',
        installationId: 'install-1',
        fullName: 'acme/agencyos',
        requestedRef: 'feature',
        refKind: 'branch',
      },
    )
    repositories.push({
      mappingId,
      projectId,
      fullName: 'acme/agencyos',
      requestedRef: 'main',
      commitSha: 'a'.repeat(40),
      localPath: '/tmp/prepared',
    })
    const result = await handle({
      namespace: 'repository_access',
      tool: 'load_source',
      arguments: sourceArgs(),
    })
    expect(result.success).toBe(true)
    expect(mocks.stage).not.toHaveBeenCalled()
    expect(plan.requests).toHaveLength(2)
  })
})
