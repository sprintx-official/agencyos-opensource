import path from 'node:path'
import { mkdtemp, mkdir, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { PreparedRepositoryContext } from './github-context.service'
import {
  compareRepositoryFiles,
  listRepositoryFiles,
  readRepositoryFile,
  RepositorySourceToolError,
  searchRepositorySource,
} from './repository-source-tools'

const commitSha = 'a'.repeat(40)
const baseSha = 'b'.repeat(40)

describe('repository source tools', () => {
  let root: string
  let contexts: PreparedRepositoryContext[]

  beforeEach(async () => {
    root = await mkdtemp(path.join(tmpdir(), 'repository-source-tools-'))
    const head = path.join(root, 'head')
    const base = path.join(root, 'base')
    await mkdir(path.join(head, 'src', 'auth'), { recursive: true })
    await mkdir(path.join(base, 'src', 'auth'), { recursive: true })
    await writeFile(
      path.join(head, 'src', 'auth', 'session.ts'),
      ['export const login = true', 'export const refreshToken = "rotated"', ''].join('\n'),
    )
    await writeFile(
      path.join(base, 'src', 'auth', 'session.ts'),
      ['export const login = true', 'export const refreshToken = "legacy"', ''].join('\n'),
    )
    await writeFile(path.join(head, 'README.md'), '# Extension\n')
    contexts = [repository(head, commitSha, 'main'), repository(base, baseSha, 'main~1')]
  })

  afterEach(async () => {
    await rm(root, { recursive: true, force: true })
  })

  it('lists bounded files with immutable coordinates', async () => {
    const result = await listRepositoryFiles(contexts, {
      repository: 'widget-extension',
      commitSha,
      path: 'src',
    })

    expect(result).toMatchObject({
      repository: 'example-org/widget-extension',
      requestedRef: 'main',
      commitSha,
      root: 'src',
      truncated: false,
    })
    expect(result.entries).toEqual([
      { path: 'src/auth', type: 'directory' },
      { path: 'src/auth/session.ts', type: 'file', size: 64 },
    ])
  })

  it('searches text and returns exact line coordinates', async () => {
    const result = await searchRepositorySource(contexts, {
      repository: 'example-org/widget-extension',
      commitSha,
      query: 'refreshToken',
    })

    expect(result.matches).toEqual([
      {
        path: 'src/auth/session.ts',
        line: 2,
        column: 14,
        text: 'export const refreshToken = "rotated"',
      },
    ])
  })

  it('reads an allowed line range', async () => {
    const result = await readRepositoryFile(contexts, {
      repository: 'mapping-extension',
      commitSha,
      path: 'src/auth/session.ts',
      startLine: 2,
      endLine: 2,
    })

    expect(result.lines).toEqual([{ line: 2, text: 'export const refreshToken = "rotated"' }])
  })

  it('compares the same path at two immutable commits', async () => {
    const result = await compareRepositoryFiles(contexts, {
      repository: 'widget-extension',
      baseCommitSha: baseSha,
      headCommitSha: commitSha,
      path: 'src/auth/session.ts',
    })

    expect(result.changes).toEqual([
      {
        line: 2,
        before: 'export const refreshToken = "legacy"',
        after: 'export const refreshToken = "rotated"',
      },
    ])
  })

  it.each(['../secret', '/etc/passwd', 'src/../README.md', '.git/config'])(
    'rejects unsafe path %s',
    async (unsafePath) => {
      await expect(
        readRepositoryFile(contexts, {
          repository: 'widget-extension',
          commitSha,
          path: unsafePath,
        }),
      ).rejects.toMatchObject({ code: 'UNSAFE_PATH' })
    },
  )

  it('rejects symlinks even when they point inside the repository', async () => {
    await symlink(
      path.join(root, 'head', 'README.md'),
      path.join(root, 'head', 'src', 'linked-readme'),
    )

    await expect(
      readRepositoryFile(contexts, {
        repository: 'widget-extension',
        commitSha,
        path: 'src/linked-readme',
      }),
    ).rejects.toMatchObject({ code: 'UNSAFE_PATH' })
  })

  it('rejects binary and oversized files', async () => {
    await writeFile(path.join(root, 'head', 'binary.dat'), Buffer.from([0, 1, 2]))
    await writeFile(path.join(root, 'head', 'large.txt'), 'x'.repeat(33))

    await expect(
      readRepositoryFile(contexts, {
        repository: 'widget-extension',
        commitSha,
        path: 'binary.dat',
      }),
    ).rejects.toMatchObject({ code: 'BINARY_FILE' })
    await expect(
      readRepositoryFile(
        contexts,
        {
          repository: 'widget-extension',
          commitSha,
          path: 'large.txt',
        },
        { maxFileBytes: 32 },
      ),
    ).rejects.toMatchObject({ code: 'FILE_TOO_LARGE' })
  })

  it('enforces depth, entry, match, line, and response limits', async () => {
    await mkdir(path.join(root, 'head', 'deep', 'one', 'two'), { recursive: true })
    await writeFile(path.join(root, 'head', 'deep', 'one', 'two', 'three.ts'), 'needle\n')
    await writeFile(path.join(root, 'head', 'matches.txt'), 'needle\nneedle\nneedle\n')

    const listed = await listRepositoryFiles(
      contexts,
      { repository: 'widget-extension', commitSha },
      { maxDepth: 1, maxEntries: 2 },
    )
    const searched = await searchRepositorySource(
      contexts,
      { repository: 'widget-extension', commitSha, query: 'needle' },
      { maxMatches: 2 },
    )
    const read = await readRepositoryFile(
      contexts,
      { repository: 'widget-extension', commitSha, path: 'matches.txt' },
      { maxReturnedLines: 2, maxResponseBytes: 8 },
    )

    expect(listed).toMatchObject({ truncated: true })
    expect(listed.entries).toHaveLength(2)
    expect(searched).toMatchObject({ truncated: true })
    expect(searched.matches).toHaveLength(2)
    expect(read).toMatchObject({ truncated: true })
    expect(Buffer.byteLength(JSON.stringify(read))).toBeLessThan(512)
  })

  it('fails ambiguous, unknown, and mismatched repository selections', async () => {
    const duplicate = {
      ...contexts[0],
      mappingId: 'other',
      fullName: 'another/widget-extension',
    }

    await expect(
      listRepositoryFiles([...contexts, duplicate], {
        repository: 'widget-extension',
        commitSha,
      }),
    ).rejects.toMatchObject({ code: 'AMBIGUOUS_REPOSITORY' })
    await expect(
      listRepositoryFiles(contexts, { repository: 'missing', commitSha }),
    ).rejects.toMatchObject({ code: 'REPOSITORY_NOT_FOUND' })
    await expect(
      listRepositoryFiles(contexts, {
        repository: 'widget-extension',
        commitSha: 'c'.repeat(40),
      }),
    ).rejects.toMatchObject({ code: 'REPOSITORY_NOT_FOUND' })
  })

  it('stops immediately when cancelled', async () => {
    const controller = new AbortController()
    controller.abort()

    await expect(
      searchRepositorySource(
        contexts,
        { repository: 'widget-extension', commitSha, query: 'login' },
        { signal: controller.signal },
      ),
    ).rejects.toMatchObject({ code: 'CANCELLED' })
  })

  it('uses bounded errors without leaking local paths', async () => {
    try {
      await readRepositoryFile(contexts, {
        repository: 'widget-extension',
        commitSha,
        path: 'missing.ts',
      })
      throw new Error('expected read to fail')
    } catch (error) {
      expect(error).toBeInstanceOf(RepositorySourceToolError)
      expect(String(error)).not.toContain(root)
    }
  })
})

function repository(
  localPath: string,
  sha: string,
  requestedRef: string,
): PreparedRepositoryContext {
  return {
    mappingId: 'mapping-extension',
    projectId: 'project-widget',
    fullName: 'example-org/widget-extension',
    requestedRef,
    commitSha: sha,
    localPath,
  }
}
