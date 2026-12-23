import { describe, expect, it } from 'vitest'
import { createProjectRepositorySchema, updateProjectRepositorySchema } from '@agencyos/validation'

describe('GitHub repository schemas', () => {
  it('accepts stable GitHub ids as strings', () => {
    expect(
      createProjectRepositorySchema.parse({
        installationId: '9007199254740993',
        repositoryId: '9007199254740995',
        configuredBranch: 'development',
      }),
    ).toEqual({
      installationId: '9007199254740993',
      repositoryId: '9007199254740995',
      configuredBranch: 'development',
    })
  })

  it('rejects server-owned mapping fields', () => {
    expect(() =>
      updateProjectRepositorySchema.parse({
        configuredBranch: 'main',
        status: 'ACTIVE',
      }),
    ).toThrow()
  })
})
