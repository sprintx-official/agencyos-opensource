import path from 'node:path'
import { lstat } from 'node:fs/promises'
import type { PreparedRepositoryContext } from './github-context.service'

export type SourceToolCode =
  | 'AMBIGUOUS_REPOSITORY'
  | 'BINARY_FILE'
  | 'CANCELLED'
  | 'FILE_NOT_FOUND'
  | 'FILE_TOO_LARGE'
  | 'INVALID_INPUT'
  | 'REPOSITORY_NOT_FOUND'
  | 'UNSAFE_PATH'

export interface SourceToolOptions {
  signal?: AbortSignal
  maxDepth?: number
  maxEntries?: number
  maxMatches?: number
  maxFileBytes?: number
  maxReturnedLines?: number
  maxResponseBytes?: number
}

export interface RepositorySelector {
  repository: string
  commitSha: string
}

const defaults = {
  maxDepth: 20,
  maxEntries: 2_000,
  maxMatches: 100,
  maxFileBytes: 1024 * 1024,
  maxReturnedLines: 400,
  maxResponseBytes: 256 * 1024,
}

export class RepositorySourceToolError extends Error {
  constructor(readonly code: SourceToolCode) {
    super(sourceToolMessage(code))
    this.name = 'RepositorySourceToolError'
  }
}

export async function resolveSafePath(
  root: string,
  relative: string,
  allowRoot: boolean,
): Promise<string> {
  if (!relative && allowRoot) return root
  const segments = relative.split('/')
  let current = root
  for (const segment of segments) {
    current = path.join(current, segment)
    const info = await safeLstat(current)
    if (info.isSymbolicLink()) throw new RepositorySourceToolError('UNSAFE_PATH')
  }
  const relativeResult = path.relative(root, current)
  if (relativeResult.startsWith('..') || path.isAbsolute(relativeResult)) {
    throw new RepositorySourceToolError('UNSAFE_PATH')
  }
  return current
}

export async function safeLstat(target: string) {
  try {
    return await lstat(target)
  } catch {
    throw new RepositorySourceToolError('FILE_NOT_FOUND')
  }
}

export function selectRepository(
  contexts: PreparedRepositoryContext[],
  input: RepositorySelector,
): PreparedRepositoryContext {
  const selected = contexts.filter(
    (context) =>
      context.commitSha === input.commitSha &&
      [context.mappingId, context.fullName, path.posix.basename(context.fullName)].includes(
        input.repository,
      ),
  )
  if (selected.length === 0) throw new RepositorySourceToolError('REPOSITORY_NOT_FOUND')
  if (selected.length > 1) throw new RepositorySourceToolError('AMBIGUOUS_REPOSITORY')
  return selected[0]
}

export function normalizeRelativePath(value?: string, allowEmpty = true): string {
  if (value === undefined || value === '') {
    if (allowEmpty) return ''
    throw new RepositorySourceToolError('INVALID_INPUT')
  }
  if (
    value.includes('\\') ||
    value.includes('\0') ||
    path.posix.isAbsolute(value) ||
    value.split('/').some((segment) => !segment || segment === '.' || segment === '..') ||
    value.split('/').includes('.git')
  ) {
    throw new RepositorySourceToolError('UNSAFE_PATH')
  }
  return value
}

export function validateQuery(value: string): string {
  const query = value.trim()
  if (!query || query.length > 256 || query.includes('\0')) {
    throw new RepositorySourceToolError('INVALID_INPUT')
  }
  return query
}

export function withDefaults(options: SourceToolOptions): Required<SourceToolOptions> {
  return {
    signal: options.signal ?? new AbortController().signal,
    maxDepth: limit(options.maxDepth, defaults.maxDepth, true),
    maxEntries: limit(options.maxEntries, defaults.maxEntries),
    maxMatches: limit(options.maxMatches, defaults.maxMatches),
    maxFileBytes: limit(options.maxFileBytes, defaults.maxFileBytes),
    maxReturnedLines: limit(options.maxReturnedLines, defaults.maxReturnedLines),
    maxResponseBytes: limit(options.maxResponseBytes, defaults.maxResponseBytes),
  }
}

export function positiveInteger(value: number | undefined, fallback: number): number {
  if (value === undefined) return fallback
  if (!Number.isInteger(value) || value < 1) throw new RepositorySourceToolError('INVALID_INPUT')
  return value
}

export function coordinates(repository: PreparedRepositoryContext) {
  return {
    repository: repository.fullName,
    requestedRef: repository.requestedRef,
    commitSha: repository.commitSha,
  }
}

export function boundedLine(value: string): string {
  return value.slice(0, 2_000)
}

export function assertActive(signal: AbortSignal) {
  if (signal.aborted) throw new RepositorySourceToolError('CANCELLED')
}

function limit(value: number | undefined, fallback: number, allowZero = false): number {
  if (value === undefined) return fallback
  if (!Number.isInteger(value) || value < (allowZero ? 0 : 1)) {
    throw new RepositorySourceToolError('INVALID_INPUT')
  }
  return Math.min(value, fallback)
}

function sourceToolMessage(code: SourceToolCode): string {
  const messages: Record<SourceToolCode, string> = {
    AMBIGUOUS_REPOSITORY: 'Repository selection is ambiguous',
    BINARY_FILE: 'Binary repository files cannot be read',
    CANCELLED: 'Repository source operation was cancelled',
    FILE_NOT_FOUND: 'Repository file was not found',
    FILE_TOO_LARGE: 'Repository file exceeds the read limit',
    INVALID_INPUT: 'Repository source input is invalid',
    REPOSITORY_NOT_FOUND: 'Prepared repository was not found',
    UNSAFE_PATH: 'Repository path is not allowed',
  }
  return messages[code]
}
