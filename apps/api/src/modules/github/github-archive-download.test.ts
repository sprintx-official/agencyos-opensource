import { beforeEach, describe, expect, it, vi } from 'vitest'

const createInstallationToken = vi.hoisted(() => vi.fn())
vi.mock('./github-api.client', () => ({ createInstallationToken }))

import { downloadRepositoryArchive } from './github-archive-download'
import type { ResolvedRepositoryRef } from './github-ref.service'

const ref: ResolvedRepositoryRef = {
  mappingId: 'mapping-1',
  projectId: 'project-1',
  repositoryId: '99',
  installationId: '42',
  fullName: 'acme/api',
  requestedRef: 'main',
  refKind: 'default',
  commitSha: 'a'.repeat(40),
  archiveRef: 'a'.repeat(40),
}

beforeEach(() => {
  vi.unstubAllGlobals()
  vi.clearAllMocks()
  delete process.env.GITHUB_SNAPSHOT_MAX_ARCHIVE_BYTES
  createInstallationToken.mockResolvedValue({ token: 'installation-secret' })
})

describe('bounded GitHub archive download', () => {
  it('rejects a declared archive larger than the limit', async () => {
    process.env.GITHUB_SNAPSHOT_MAX_ARCHIVE_BYTES = '4'
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(new Uint8Array([1]), {
          status: 200,
          headers: { 'content-length': '5' },
        }),
      ),
    )
    await expect(downloadRepositoryArchive(ref)).rejects.toMatchObject({
      code: 'SNAPSHOT_TOO_LARGE',
    })
  })

  it('rejects streaming overflow even without content length', async () => {
    process.env.GITHUB_SNAPSHOT_MAX_ARCHIVE_BYTES = '4'
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response(new Uint8Array([1, 2, 3, 4, 5]), { status: 200 })),
    )
    await expect(downloadRepositoryArchive(ref)).rejects.toMatchObject({
      code: 'SNAPSHOT_TOO_LARGE',
    })
  })

  it('returns a bounded archive without exposing the token', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response(new Uint8Array([1, 2, 3]), { status: 200 })),
    )
    await expect(downloadRepositoryArchive(ref)).resolves.toEqual(Buffer.from([1, 2, 3]))
  })
})
