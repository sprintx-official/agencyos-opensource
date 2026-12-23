import path from 'node:path'
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { PreparedRepositoryContext } from '../../github/github-context.service'
import { buildRepositoryDynamicTools, createRepositoryToolHandler } from './repository-tool-defs'

const commitSha = 'a'.repeat(40)

describe('Ghazi repository tools', () => {
  let root: string
  let repositories: PreparedRepositoryContext[]

  beforeEach(async () => {
    root = await mkdtemp(path.join(tmpdir(), 'ghazi-repository-tools-'))
    await mkdir(path.join(root, 'src'), { recursive: true })
    await writeFile(path.join(root, 'src', 'session.ts'), 'const refreshToken = "rotated"\n')
    repositories = [
      {
        mappingId: 'mapping-extension',
        projectId: 'project-widget',
        fullName: 'example-org/widget-extension',
        requestedRef: 'main',
        commitSha,
        localPath: root,
      },
    ]
  })

  afterEach(async () => {
    await rm(root, { recursive: true, force: true })
  })

  it('defines one repository namespace with strict source tools', () => {
    expect(buildRepositoryDynamicTools(repositories)).toEqual([
      expect.objectContaining({
        type: 'namespace',
        name: 'repository',
        tools: [
          expect.objectContaining({ type: 'function', name: 'list_files' }),
          expect.objectContaining({ type: 'function', name: 'search_source' }),
          expect.objectContaining({ type: 'function', name: 'read_file' }),
          expect.objectContaining({ type: 'function', name: 'compare_file' }),
        ],
      }),
    ])
  })

  it('executes a bounded read and returns app-server content items', async () => {
    const handler = createRepositoryToolHandler(repositories)
    const result = await handler({
      namespace: 'repository',
      tool: 'read_file',
      arguments: {
        repository: 'widget-extension',
        commitSha,
        path: 'src/session.ts',
        startLine: 1,
        endLine: 1,
      },
    })

    expect(result.success).toBe(true)
    expect(JSON.parse(result.contentItems[0].text)).toMatchObject({
      repository: 'example-org/widget-extension',
      commitSha,
      lines: [{ line: 1, text: 'const refreshToken = "rotated"' }],
    })
  })

  it.each([
    {
      namespace: 'unknown',
      tool: 'read_file',
      arguments: { repository: 'widget-extension', commitSha, path: 'src/session.ts' },
    },
    {
      namespace: 'repository',
      tool: 'unknown',
      arguments: { repository: 'widget-extension', commitSha, path: 'src/session.ts' },
    },
    {
      namespace: 'repository',
      tool: 'read_file',
      arguments: { repository: 'widget-extension', commitSha, path: '../secret' },
    },
    {
      namespace: 'repository',
      tool: 'search_source',
      arguments: { repository: 'widget-extension', commitSha, query: '' },
    },
  ])('fails closed with a bounded tool result', async (request) => {
    const handler = createRepositoryToolHandler(repositories)
    const result = await handler(request)

    expect(result.success).toBe(false)
    expect(result.contentItems).toEqual([
      {
        type: 'inputText',
        text: expect.stringMatching(/^Repository tool failed: [A-Z_]+$/),
      },
    ])
    expect(result.contentItems[0].text).not.toContain(root)
  })

  it('propagates cancellation as a safe tool failure', async () => {
    const controller = new AbortController()
    controller.abort()
    const handler = createRepositoryToolHandler(repositories, controller.signal)

    await expect(
      handler({
        namespace: 'repository',
        tool: 'list_files',
        arguments: { repository: 'widget-extension', commitSha },
      }),
    ).resolves.toEqual({
      success: false,
      contentItems: [{ type: 'inputText', text: 'Repository tool failed: CANCELLED' }],
    })
  })
})
