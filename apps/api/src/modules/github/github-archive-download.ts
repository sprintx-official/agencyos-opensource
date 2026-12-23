import { createInstallationToken } from './github-api.client'
import {
  GitHubSnapshotError,
  normalizeSnapshotError,
  type ResolvedRepositoryRef,
} from './github-ref.service'

const githubApiUrl = 'https://api.github.com'

export async function downloadRepositoryArchive(
  ref: ResolvedRepositoryRef,
  signal?: AbortSignal,
): Promise<Buffer> {
  const maxBytes = envInt('GITHUB_SNAPSHOT_MAX_ARCHIVE_BYTES', 200 * 1024 * 1024)
  const timeoutMs = envInt('GITHUB_SNAPSHOT_TIMEOUT_MS', 60_000)
  const controller = new AbortController()
  const abort = () => controller.abort()
  signal?.addEventListener('abort', abort, { once: true })
  const timeout = setTimeout(abort, timeoutMs)

  try {
    const token = (await createInstallationToken(ref.installationId, ref.repositoryId)).token
    const response = await fetch(`${githubApiUrl}/repos/${ref.fullName}/zipball/${ref.commitSha}`, {
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token}`,
        'User-Agent': 'AgencyOS-GitHub-Integration',
        'X-GitHub-Api-Version': '2026-03-10',
      },
      redirect: 'follow',
      signal: controller.signal,
    })
    if (!response.ok) {
      throw normalizeSnapshotError(
        {
          status: response.status,
          requestId: response.headers.get('x-github-request-id') ?? undefined,
        },
        ref.fullName,
      )
    }
    const declared = Number(response.headers.get('content-length'))
    if (Number.isFinite(declared) && declared > maxBytes) {
      throw new GitHubSnapshotError('SNAPSHOT_TOO_LARGE', ref.fullName)
    }
    if (!response.body) throw new GitHubSnapshotError('CORRUPT_ARCHIVE', ref.fullName)

    const reader = response.body.getReader()
    const chunks: Buffer[] = []
    let total = 0
    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      total += value.byteLength
      if (total > maxBytes) {
        controller.abort()
        throw new GitHubSnapshotError('SNAPSHOT_TOO_LARGE', ref.fullName)
      }
      chunks.push(Buffer.from(value))
    }
    return Buffer.concat(chunks, total)
  } catch (error) {
    if (error instanceof GitHubSnapshotError) throw error
    if (controller.signal.aborted) {
      throw new GitHubSnapshotError('SNAPSHOT_TIMEOUT', ref.fullName)
    }
    throw normalizeSnapshotError(error, ref.fullName)
  } finally {
    clearTimeout(timeout)
    signal?.removeEventListener('abort', abort)
  }
}

function envInt(name: string, fallback: number): number {
  const value = Number(process.env[name])
  return Number.isInteger(value) && value > 0 ? value : fallback
}
