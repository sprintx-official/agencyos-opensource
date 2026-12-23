import { describe, expect, it } from 'vitest'
import {
  canConfigureProjectRepositories,
  shouldShowProjectRepositories,
} from './project-repository-permissions'

describe('project repository permissions', () => {
  it('shows internal metadata and limits configuration roles', () => {
    expect(canConfigureProjectRepositories('OWNER')).toBe(true)
    expect(canConfigureProjectRepositories('BUILDER')).toBe(true)
    expect(canConfigureProjectRepositories('BD')).toBe(false)
    expect(shouldShowProjectRepositories('BD')).toBe(true)
    expect(shouldShowProjectRepositories('CLIENT')).toBe(false)
  })
})
