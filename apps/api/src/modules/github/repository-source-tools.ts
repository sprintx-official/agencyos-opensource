import { open, readdir, readFile } from 'node:fs/promises'
import type { PreparedRepositoryContext } from './github-context.service'
import {
  assertActive,
  boundedLine,
  coordinates,
  normalizeRelativePath,
  positiveInteger,
  RepositorySourceToolError,
  resolveSafePath,
  safeLstat,
  selectRepository,
  validateQuery,
  withDefaults,
  type RepositorySelector,
  type SourceToolOptions,
} from './repository-source-tool-utils'

export { RepositorySourceToolError } from './repository-source-tool-utils'

export async function listRepositoryFiles(
  contexts: PreparedRepositoryContext[],
  input: RepositorySelector & { path?: string },
  options: SourceToolOptions = {},
) {
  const limits = withDefaults(options)
  const repository = selectRepository(contexts, input)
  const relativeRoot = normalizeRelativePath(input.path)
  const root = await resolveSafePath(repository.localPath, relativeRoot, true)
  const rootInfo = await safeLstat(root)
  if (!rootInfo.isDirectory()) throw new RepositorySourceToolError('INVALID_INPUT')
  const entries: Array<{ path: string; type: 'directory' | 'file'; size?: number }> = []
  let truncated = false

  const walk = async (directory: string, relative: string, depth: number): Promise<void> => {
    assertActive(limits.signal)
    if (depth > limits.maxDepth) {
      truncated = true
      return
    }
    const children = (await readdir(directory, { withFileTypes: true })).sort((left, right) =>
      left.name.localeCompare(right.name),
    )
    for (const child of children) {
      assertActive(limits.signal)
      if (child.name === '.git') continue
      if (entries.length >= limits.maxEntries) {
        truncated = true
        return
      }
      const childRelative = relative ? `${relative}/${child.name}` : child.name
      const childPath = await resolveSafePath(repository.localPath, childRelative, true)
      const info = await safeLstat(childPath)
      if (info.isSymbolicLink()) throw new RepositorySourceToolError('UNSAFE_PATH')
      if (info.isDirectory()) {
        entries.push({ path: childRelative, type: 'directory' })
        if (depth === limits.maxDepth) truncated = true
        else await walk(childPath, childRelative, depth + 1)
      } else if (info.isFile()) {
        entries.push({ path: childRelative, type: 'file', size: info.size })
      }
    }
  }

  await walk(root, relativeRoot, 0)
  return { ...coordinates(repository), root: relativeRoot || '.', entries, truncated }
}

export async function searchRepositorySource(
  contexts: PreparedRepositoryContext[],
  input: RepositorySelector & { query: string; path?: string; caseSensitive?: boolean },
  options: SourceToolOptions = {},
) {
  const limits = withDefaults(options)
  const query = validateQuery(input.query)
  const repository = selectRepository(contexts, input)
  const relativeRoot = normalizeRelativePath(input.path)
  const root = await resolveSafePath(repository.localPath, relativeRoot, true)
  const rootInfo = await safeLstat(root)
  const files = rootInfo.isFile()
    ? { paths: [relativeRoot], truncated: false }
    : await collectFiles(repository.localPath, relativeRoot, limits)
  const matches: Array<{ path: string; line: number; column: number; text: string }> = []
  let truncated = files.truncated
  const needle = input.caseSensitive ? query : query.toLocaleLowerCase()
  let responseBytes = 0

  for (const relative of files.paths) {
    assertActive(limits.signal)
    const file = await readTextFile(repository.localPath, relative, limits)
    if (file === null) continue
    const lines = file.split(/\r?\n/)
    for (let index = 0; index < lines.length; index += 1) {
      const haystack = input.caseSensitive ? lines[index] : lines[index].toLocaleLowerCase()
      const column = haystack.indexOf(needle)
      if (column < 0) continue
      const text = boundedLine(lines[index])
      const bytes = Buffer.byteLength(relative) + Buffer.byteLength(text) + 32
      if (matches.length >= limits.maxMatches || responseBytes + bytes > limits.maxResponseBytes) {
        truncated = true
        break
      }
      matches.push({ path: relative, line: index + 1, column: column + 1, text })
      responseBytes += bytes
    }
    if (truncated && matches.length >= limits.maxMatches) break
  }
  return { ...coordinates(repository), query, matches, truncated }
}

export async function readRepositoryFile(
  contexts: PreparedRepositoryContext[],
  input: RepositorySelector & { path: string; startLine?: number; endLine?: number },
  options: SourceToolOptions = {},
) {
  const limits = withDefaults(options)
  const repository = selectRepository(contexts, input)
  const relative = normalizeRelativePath(input.path, false)
  const content = await requireTextFile(repository.localPath, relative, limits)
  const allLines = content.split(/\r?\n/)
  const startLine = positiveInteger(input.startLine, 1)
  const requestedEnd = positiveInteger(input.endLine, allLines.length)
  if (requestedEnd < startLine) throw new RepositorySourceToolError('INVALID_INPUT')
  const endLine = Math.min(requestedEnd, allLines.length)
  const lines: Array<{ line: number; text: string }> = []
  let responseBytes = 0
  let truncated = requestedEnd > endLine

  for (let line = startLine; line <= endLine; line += 1) {
    assertActive(limits.signal)
    const text = boundedLine(allLines[line - 1] ?? '')
    const bytes = Buffer.byteLength(text) + 16
    if (
      lines.length >= limits.maxReturnedLines ||
      responseBytes + bytes > limits.maxResponseBytes
    ) {
      truncated = true
      break
    }
    lines.push({ line, text })
    responseBytes += bytes
  }
  return {
    ...coordinates(repository),
    path: relative,
    totalLines: allLines.length,
    lines,
    truncated,
  }
}

export async function compareRepositoryFiles(
  contexts: PreparedRepositoryContext[],
  input: {
    repository: string
    baseCommitSha: string
    headCommitSha: string
    path: string
  },
  options: SourceToolOptions = {},
) {
  const limits = withDefaults(options)
  const base = selectRepository(contexts, {
    repository: input.repository,
    commitSha: input.baseCommitSha,
  })
  const head = selectRepository(contexts, {
    repository: input.repository,
    commitSha: input.headCommitSha,
  })
  const relative = normalizeRelativePath(input.path, false)
  const before = (await requireTextFile(base.localPath, relative, limits)).split(/\r?\n/)
  const after = (await requireTextFile(head.localPath, relative, limits)).split(/\r?\n/)
  const changes: Array<{ line: number; before: string | null; after: string | null }> = []
  let responseBytes = 0
  let truncated = false

  for (let index = 0; index < Math.max(before.length, after.length); index += 1) {
    assertActive(limits.signal)
    if (before[index] === after[index]) continue
    const change = {
      line: index + 1,
      before: before[index] === undefined ? null : boundedLine(before[index]),
      after: after[index] === undefined ? null : boundedLine(after[index]),
    }
    const bytes = Buffer.byteLength(JSON.stringify(change))
    if (
      changes.length >= limits.maxReturnedLines ||
      responseBytes + bytes > limits.maxResponseBytes
    ) {
      truncated = true
      break
    }
    changes.push(change)
    responseBytes += bytes
  }
  return {
    repository: head.fullName,
    requestedRef: head.requestedRef,
    baseCommitSha: base.commitSha,
    headCommitSha: head.commitSha,
    path: relative,
    changes,
    truncated,
  }
}

async function collectFiles(
  repositoryRoot: string,
  relativeRoot: string,
  limits: Required<SourceToolOptions>,
) {
  const paths: string[] = []
  let truncated = false
  const walk = async (relative: string, depth: number): Promise<void> => {
    assertActive(limits.signal)
    if (depth > limits.maxDepth) {
      truncated = true
      return
    }
    const directory = await resolveSafePath(repositoryRoot, relative, true)
    const entries = (await readdir(directory, { withFileTypes: true })).sort((left, right) =>
      left.name.localeCompare(right.name),
    )
    for (const entry of entries) {
      if (entry.name === '.git') continue
      if (paths.length >= limits.maxEntries) {
        truncated = true
        return
      }
      const child = relative ? `${relative}/${entry.name}` : entry.name
      const target = await resolveSafePath(repositoryRoot, child, true)
      const info = await safeLstat(target)
      if (info.isSymbolicLink()) throw new RepositorySourceToolError('UNSAFE_PATH')
      if (info.isDirectory()) {
        if (depth === limits.maxDepth) truncated = true
        else await walk(child, depth + 1)
      } else if (info.isFile()) {
        paths.push(child)
      }
    }
  }
  await walk(relativeRoot, 0)
  return { paths, truncated }
}

async function requireTextFile(
  repositoryRoot: string,
  relative: string,
  limits: Required<SourceToolOptions>,
) {
  const content = await readTextFile(repositoryRoot, relative, limits)
  if (content === null) throw new RepositorySourceToolError('BINARY_FILE')
  return content
}

async function readTextFile(
  repositoryRoot: string,
  relative: string,
  limits: Required<SourceToolOptions>,
): Promise<string | null> {
  assertActive(limits.signal)
  const target = await resolveSafePath(repositoryRoot, relative, false)
  const info = await safeLstat(target)
  if (!info.isFile()) throw new RepositorySourceToolError('FILE_NOT_FOUND')
  if (info.size > limits.maxFileBytes) throw new RepositorySourceToolError('FILE_TOO_LARGE')
  const handle = await open(target, 'r')
  try {
    const probe = Buffer.alloc(Math.min(info.size, 8_192))
    if (probe.length > 0) await handle.read(probe, 0, probe.length, 0)
    if (probe.includes(0)) return null
  } finally {
    await handle.close()
  }
  return readFile(target, 'utf8')
}
