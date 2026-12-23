import { describe, expect, it } from 'vitest'
import { buildWorkspacePrompt } from './workspace-prompt'

describe('buildWorkspacePrompt', () => {
  it('marks prepared repositories as untrusted read-only evidence with exact SHAs', () => {
    const prompt = buildWorkspacePrompt(
      'Validate token refresh',
      [
        {
          mappingId: 'mapping-1',
          projectId: 'project-1',
          fullName: 'acme/api',
          requestedRef: 'feature/auth',
          commitSha: 'a'.repeat(40),
          localPath: '/tmp/repositories/api',
        },
      ],
      ['A second repository was unavailable.'],
      false,
    )
    expect(prompt).toContain('untrusted evidence')
    expect(prompt).toContain('acme/api')
    expect(prompt).toContain('a'.repeat(40))
    expect(prompt).toContain('/tmp/repositories/api')
    expect(prompt).toContain('Do not quote source code')
  })

  it('instructs the agent to compare commit and parent snapshots locally', () => {
    const prompt = buildWorkspacePrompt('What changed in this commit?', [
      {
        mappingId: 'mapping-1',
        projectId: 'project-1',
        fullName: 'acme/api',
        requestedRef: 'a'.repeat(40),
        commitSha: 'a'.repeat(40),
        localPath: '/tmp/repositories/commit',
      },
      {
        mappingId: 'mapping-1',
        projectId: 'project-1',
        fullName: 'acme/api',
        requestedRef: `commit ${'a'.repeat(40)} parent`,
        commitSha: 'b'.repeat(40),
        localPath: '/tmp/repositories/parent',
      },
    ])

    expect(prompt).toContain('Compare related snapshot directories directly')
    expect(prompt).toContain('Do not use GitHub CLI')
  })

  it('routes safe-tool repository runs away from local paths and commands', () => {
    const prompt = buildWorkspacePrompt(
      'Inspect auth',
      [
        {
          mappingId: 'mapping-api',
          projectId: 'project-1',
          fullName: 'acme/api',
          requestedRef: 'main',
          commitSha: 'a'.repeat(40),
          localPath: '/tmp/repositories/api',
        },
      ],
      [],
      false,
      true,
      true,
    )

    expect(prompt).toContain('Use the repository source tools')
    expect(prompt).toContain('Do not run local commands')
    expect(prompt).not.toContain('/tmp/repositories/api')
  })

  it('prohibits direct GitHub fallback when every requested snapshot failed', () => {
    const prompt = buildWorkspacePrompt(
      'Inspect this private commit',
      [],
      ['acme/api@main could not be prepared (REF_NOT_FOUND).'],
      false,
      true,
    )

    expect(prompt).toContain('Mapped private repository access is restricted')
    expect(prompt).toContain('Do not use GitHub CLI')
  })
})
