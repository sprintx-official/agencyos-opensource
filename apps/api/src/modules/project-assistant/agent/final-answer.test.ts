import { beforeEach, describe, expect, it, vi } from 'vitest'
import { REPOSITORY_EVIDENCE_MISSING_MESSAGE } from '../../github/repository-output-policy'
import { prepareFinalAnswer } from './final-answer'

const mocks = vi.hoisted(() => ({ warn: vi.fn() }))

vi.mock('../../../shared/lib/logger', () => ({
  logger: { warn: mocks.warn },
}))

const commitSha = 'a'.repeat(40)

describe('Ghazi final answer', () => {
  beforeEach(() => mocks.warn.mockClear())

  it('logs a stable event when repository citations are missing', async () => {
    const result = await prepareFinalAnswer({
      finalText: 'The issue is fixed.',
      repositories: [
        {
          mappingId: 'mapping-1',
          projectId: 'project-1',
          fullName: 'example-org/agencyos',
          requestedRef: 'main',
          commitSha,
          localPath: '/missing',
        },
      ],
      repositoryPlan: {
        mode: 'source',
        requests: [],
        notices: [],
        allowSourceSnippet: false,
        actorUserId: 'user-1',
        agent: 'GHAZI',
      },
    })

    expect(result).toBe(REPOSITORY_EVIDENCE_MISSING_MESSAGE)
    expect(mocks.warn).toHaveBeenCalledWith(
      {
        event: 'repository_evidence_rejected',
        reason: 'missing_citations',
        repositoryMappingIds: ['mapping-1'],
        repositoryShas: [commitSha],
      },
      'repository answer rejected because evidence citations were missing',
    )
  })
})
