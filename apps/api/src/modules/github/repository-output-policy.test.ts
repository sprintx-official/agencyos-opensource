import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import {
  hasRepositoryEvidence,
  redactRepositorySecrets,
  sanitizeRepositoryAnswer,
} from './repository-output-policy'
import type { RepositoryContextPlan } from './repository-context-plan'

const directories: string[] = []
const plan: RepositoryContextPlan = {
  mode: 'source',
  requests: [],
  notices: [],
  allowSourceSnippet: false,
  actorUserId: 'user-1',
  agent: 'GHAZI',
}

afterEach(async () => {
  await Promise.all(directories.splice(0).map((directory) => rm(directory, { recursive: true })))
})

describe('repository output policy', () => {
  it('redacts high-confidence credentials', () => {
    const value = [
      `token=${'ghp_'}abcdefghijklmnopqrstuvwxyz123456`,
      `AWS=${'AKIA' + 'IOSFODNN7EXAMPLE'}`,
      'DATABASE_SECRET=super-secret-value',
      '-----BEGIN PRIVATE KEY-----\nsecret\n-----END PRIVATE KEY-----',
    ].join('\n')
    expect(redactRepositorySecrets(value)).not.toMatch(/ghp_|AKIA|super-secret|BEGIN PRIVATE/)
  })

  it('omits source fences without explicit permission', () => {
    expect(sanitizeRepositoryAnswer('Explanation\n```ts\nconst value = 1\n```', plan)).toContain(
      'Source snippet omitted',
    )
    expect(sanitizeRepositoryAnswer('Explanation\n```ts\nconst value = 1', plan)).not.toContain(
      'const value',
    )
  })

  it('caps explicitly requested snippets at 80 lines', () => {
    const lines = Array.from({ length: 100 }, (_, index) => `line ${index + 1}`).join('\n')
    const result = sanitizeRepositoryAnswer(`\`\`\`ts\n${lines}\n\`\`\``, {
      ...plan,
      allowSourceSnippet: true,
    })
    expect(result).toContain('snippet truncated')
    expect(result).not.toContain('line 100')
  })

  it('requires a verified repository, ref, full commit, path, and line tuple', async () => {
    const directory = await mkdtemp(path.join(tmpdir(), 'github-policy-evidence-'))
    directories.push(directory)
    await writeFile(path.join(directory, 'index.ts'), 'line one\nline two\nline three')
    const repositories = [
      {
        mappingId: 'mapping-1',
        projectId: 'project-1',
        fullName: 'acme/api',
        requestedRef: 'main',
        commitSha: 'a'.repeat(40),
        localPath: directory,
      },
    ]

    await expect(
      hasRepositoryEvidence(
        `Validated against acme/api ref main at ${'a'.repeat(40)} in index.ts:2.`,
        repositories,
      ),
    ).resolves.toBe(true)
    await expect(
      hasRepositoryEvidence(
        [
          `Validated against acme/api ref main at ${'a'.repeat(40)} in index.ts:2.`,
          '```ts',
          'return early',
          '```',
        ].join('\n'),
        repositories,
      ),
    ).resolves.toBe(true)
    await expect(
      hasRepositoryEvidence(
        `Validated against acme/api ref main at ${'a'.repeat(7)} in index.ts:2.`,
        repositories,
      ),
    ).resolves.toBe(false)
    await expect(hasRepositoryEvidence('The issue appears fixed now.', repositories)).resolves.toBe(
      false,
    )
  })

  it('rejects mixed evidence tuples and uncited issue classifications', async () => {
    const firstDirectory = await mkdtemp(path.join(tmpdir(), 'github-policy-first-'))
    const secondDirectory = await mkdtemp(path.join(tmpdir(), 'github-policy-second-'))
    directories.push(firstDirectory, secondDirectory)
    await writeFile(path.join(firstDirectory, 'first.ts'), 'first')
    await writeFile(path.join(secondDirectory, 'second.ts'), 'second')
    const firstSha = 'a'.repeat(40)
    const secondSha = 'b'.repeat(40)
    const repositories = [
      {
        mappingId: 'mapping-1',
        projectId: 'project-1',
        fullName: 'acme/first',
        requestedRef: 'main',
        commitSha: firstSha,
        localPath: firstDirectory,
      },
      {
        mappingId: 'mapping-2',
        projectId: 'project-1',
        fullName: 'acme/second',
        requestedRef: 'develop',
        commitSha: secondSha,
        localPath: secondDirectory,
      },
    ]

    await expect(
      hasRepositoryEvidence(`acme/first ref main at ${secondSha} in first.ts:1`, repositories),
    ).resolves.toBe(false)
    await expect(
      hasRepositoryEvidence(
        [
          `- First issue is resolved — acme/first ref main ${firstSha} first.ts:1`,
          '- Second issue is unresolved.',
        ].join('\n'),
        repositories,
      ),
    ).resolves.toBe(false)
    await expect(
      hasRepositoryEvidence(
        [
          `Checked acme/first ref main ${firstSha} first.ts:1`,
          'The missing-snapshot guard returns early.',
        ].join('\n'),
        repositories,
      ),
    ).resolves.toBe(false)
    await expect(
      hasRepositoryEvidence(
        ['# All issues are resolved', `Evidence: acme/first ref main ${firstSha} first.ts:1`].join(
          '\n',
        ),
        repositories,
      ),
    ).resolves.toBe(false)
    await expect(
      hasRepositoryEvidence(
        [
          `Evidence: acme/first ref main ${firstSha} first.ts:1`,
          '```ts',
          'All remaining issues are resolved',
        ].join('\n'),
        repositories,
      ),
    ).resolves.toBe(false)
  })
})
