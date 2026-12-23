import { access, chmod, lstat, mkdtemp, readFile, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import AdmZip from 'adm-zip'
import { afterEach, describe, expect, it } from 'vitest'
import { extractRepositoryArchive } from './github-archive-extract'

const directories: string[] = []

afterEach(async () => {
  await Promise.all(directories.map((directory) => makeWritable(directory)))
  await Promise.all(
    directories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })),
  )
})

describe('safe GitHub archive extraction', () => {
  it('strips the GitHub top-level folder and writes read-only files', async () => {
    const root = await mkdtemp(path.join(tmpdir(), 'github-extract-'))
    directories.push(root)
    const destination = path.join(root, 'repository')
    const zip = new AdmZip()
    zip.addFile('owner-repo-sha/', Buffer.alloc(0))
    zip.addFile('owner-repo-sha/src/index.ts', Buffer.from('export const value = 1'))

    const result = await extractRepositoryArchive(zip.toBuffer(), destination, {
      maxEntries: 10,
      maxExtractedBytes: 1024,
    })

    expect(result.entryCount).toBe(1)
    await expect(readFile(path.join(destination, 'src/index.ts'), 'utf8')).resolves.toContain(
      'value',
    )
  })

  it('rejects traversal and cleans the partial destination', async () => {
    const root = await mkdtemp(path.join(tmpdir(), 'github-extract-'))
    directories.push(root)
    const destination = path.join(root, 'repository')
    const zip = new AdmZip()
    zip.addFile('owner-repo-sha/safe.txt', Buffer.from('unsafe'))
    zip.getEntries()[0].entryName = 'owner-repo-sha/../escape.txt'

    await expect(
      extractRepositoryArchive(zip.toBuffer(), destination, {
        maxEntries: 10,
        maxExtractedBytes: 1024,
      }),
    ).rejects.toMatchObject({ code: 'UNSAFE_ARCHIVE' })
    await expect(access(destination)).rejects.toBeTruthy()
  })

  it('rejects declared extracted bytes above the limit before writing', async () => {
    const root = await mkdtemp(path.join(tmpdir(), 'github-extract-'))
    directories.push(root)
    const destination = path.join(root, 'repository')
    const zip = new AdmZip()
    zip.addFile('owner-repo-sha/large.txt', Buffer.alloc(128))

    await expect(
      extractRepositoryArchive(zip.toBuffer(), destination, {
        maxEntries: 10,
        maxExtractedBytes: 64,
      }),
    ).rejects.toMatchObject({ code: 'SNAPSHOT_TOO_LARGE' })
  })
})

async function makeWritable(target: string): Promise<void> {
  const info = await lstat(target).catch(() => null)
  if (!info?.isDirectory()) return
  await chmod(target, 0o700)
  const entries = await readdir(target, { withFileTypes: true })
  await Promise.all(
    entries
      .filter((entry) => entry.isDirectory())
      .map((entry) => makeWritable(path.join(target, entry.name))),
  )
}
