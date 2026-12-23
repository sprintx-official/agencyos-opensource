import path from 'node:path'
import { chmod, lstat, mkdir, readdir, writeFile } from 'node:fs/promises'
import { prisma } from '../../shared/lib/prisma'
import { downloadRepositoryArchive } from './github-archive-download'
import { extractRepositoryArchive } from './github-archive-extract'
import { resolveRepositoryRef, type ResolvedRepositoryRef } from './github-ref.service'
import type { RepositoryContextPlan } from './repository-context-plan'

export interface PreparedRepositoryContext {
  mappingId: string
  projectId: string
  fullName: string
  requestedRef: string
  commitSha: string
  localPath: string
  archivePath?: string
}

export async function stageRepositoryContexts(
  workspace: string,
  plan: RepositoryContextPlan,
  existingContexts: PreparedRepositoryContext[] = [],
): Promise<PreparedRepositoryContext[]> {
  if (plan.mode !== 'source' || plan.requests.length === 0) return []
  const repositoryRoot = path.join(workspace, 'repositories')
  const archiveRoot = path.join(workspace, 'repository-archives')
  await mkdir(repositoryRoot, { recursive: true, mode: 0o700 })
  await mkdir(archiveRoot, { recursive: true, mode: 0o700 })
  const prepared: PreparedRepositoryContext[] = []

  for (const request of plan.requests) {
    const startedAt = new Date()
    const started = Date.now()
    let resolvedCommitSha: string | undefined
    let outcome = 'SUCCESS'
    let errorCategory: string | undefined
    try {
      const resolved = await resolveRepositoryRef(request)
      resolvedCommitSha = resolved.commitSha
      const head = await prepareSnapshot(
        repositoryRoot,
        archiveRoot,
        resolved,
        request.requestedRef,
        [...existingContexts, ...prepared],
      )
      if (resolved.baseCommitSha) {
        try {
          prepared.push(
            await prepareSnapshot(
              repositoryRoot,
              archiveRoot,
              {
                ...resolved,
                commitSha: resolved.baseCommitSha,
                archiveRef: resolved.baseCommitSha,
              },
              comparisonRef(request),
              [...existingContexts, ...prepared, head],
            ),
          )
        } catch {
          plan.notices.push(comparisonUnavailableNotice(request))
        }
      }
      await prisma.projectRepository.update({
        where: { id: request.mappingId },
        data: {
          status: 'ACTIVE',
          lastAccessedAt: new Date(),
          lastCommitSha: resolved.commitSha,
        },
      })
      prepared.push(head)
    } catch (error) {
      outcome = 'FAILED'
      errorCategory =
        error && typeof error === 'object' && 'code' in error
          ? String((error as { code: unknown }).code)
          : 'GITHUB_UNAVAILABLE'
      plan.failures ??= []
      plan.failures.push({
        fullName: request.fullName,
        requestedRef: request.requestedRef,
        code: errorCategory,
      })
      plan.notices.push(
        `${request.fullName}@${request.requestedRef} could not be prepared (${errorCategory}).`,
      )
      if (errorCategory === 'GITHUB_ACCESS_LOST') {
        await prisma.projectRepository.updateMany({
          where: { id: request.mappingId },
          data: { status: 'ACCESS_LOST' },
        })
      }
    } finally {
      await prisma.githubRepositoryAccessAudit.create({
        data: {
          projectId: request.projectId,
          projectRepositoryId: request.mappingId,
          githubRepositoryId: request.repositoryId,
          actorUserId: plan.actorUserId || null,
          agent: plan.agent,
          requestedRef: request.requestedRef,
          resolvedCommitSha,
          startedAt,
          durationMs: Date.now() - started,
          outcome,
          errorCategory,
        },
      })
    }
  }
  return prepared
}

async function prepareSnapshot(
  repositoryRoot: string,
  archiveRoot: string,
  resolved: ResolvedRepositoryRef,
  requestedRef: string,
  existingContexts: PreparedRepositoryContext[],
): Promise<PreparedRepositoryContext> {
  const existing = existingContexts.find(
    (item) => item.mappingId === resolved.mappingId && item.commitSha === resolved.commitSha,
  )
  if (existing) return { ...existing, requestedRef }
  const archive = await downloadRepositoryArchive(resolved)
  const archivePath = await persistArchive(
    archiveRoot,
    resolved.mappingId,
    resolved.commitSha,
    archive,
  )
  const localPath = path.join(
    repositoryRoot,
    `${sanitizeName(resolved.mappingId)}-${resolved.commitSha.slice(0, 12)}`,
  )
  await extractRepositoryArchive(archive, localPath, {
    maxEntries: envInt('GITHUB_SNAPSHOT_MAX_ENTRIES', 50_000),
    maxExtractedBytes: envInt('GITHUB_SNAPSHOT_MAX_EXTRACTED_BYTES', 512 * 1024 * 1024),
  })
  return {
    mappingId: resolved.mappingId,
    projectId: resolved.projectId,
    fullName: resolved.fullName,
    requestedRef,
    commitSha: resolved.commitSha,
    localPath,
    archivePath,
  }
}

function comparisonUnavailableNotice(request: RepositoryContextPlan['requests'][number]): string {
  return request.refKind === 'pull_request'
    ? `The base snapshot for ${request.fullName} PR #${request.requestedRef} was unavailable.`
    : `The parent snapshot for ${request.fullName} commit ${request.requestedRef} was unavailable.`
}

function comparisonRef(request: RepositoryContextPlan['requests'][number]): string {
  return request.refKind === 'pull_request'
    ? `PR #${request.requestedRef} base`
    : `commit ${request.requestedRef} parent`
}

export async function makeRepositoryContextsRemovable(workspace: string): Promise<void> {
  await Promise.all(
    ['repositories', 'repository-archives'].map((name) =>
      makeWritable(path.join(workspace, name)).catch(() => undefined),
    ),
  )
}

async function makeWritable(target: string): Promise<void> {
  const info = await lstat(target)
  if (!info.isDirectory()) return
  await chmod(target, 0o700)
  const entries = await readdir(target, { withFileTypes: true })
  await Promise.all(
    entries
      .filter((entry) => entry.isDirectory())
      .map((entry) => makeWritable(path.join(target, entry.name))),
  )
}

function sanitizeName(value: string): string {
  return value.replace(/[^a-zA-Z0-9_-]/g, '-')
}

async function persistArchive(
  archiveRoot: string,
  mappingId: string,
  commitSha: string,
  archive: Buffer,
): Promise<string> {
  const archivePath = path.join(
    archiveRoot,
    `${sanitizeName(mappingId)}-${commitSha.slice(0, 12)}.zip`,
  )
  await writeFile(archivePath, archive, { mode: 0o400 })
  await chmod(archivePath, 0o400)
  return archivePath
}

function envInt(name: string, fallback: number): number {
  const value = Number(process.env[name])
  return Number.isInteger(value) && value > 0 ? value : fallback
}
