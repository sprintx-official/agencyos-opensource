import path from 'node:path'
import { chmod, mkdir, rm, writeFile } from 'node:fs/promises'
import AdmZip from 'adm-zip'
import { GitHubSnapshotError } from './github-ref.service'

export interface SnapshotLimits {
  maxEntries: number
  maxExtractedBytes: number
}

export interface ExtractedArchive {
  rootPath: string
  entryCount: number
  extractedBytes: number
}

interface ValidEntry {
  entry: AdmZip.IZipEntry
  relativePath: string
  isDirectory: boolean
}

export async function extractRepositoryArchive(
  archive: Buffer,
  destination: string,
  limits: SnapshotLimits,
): Promise<ExtractedArchive> {
  try {
    const entries = validateEntries(archive, destination, limits)
    await mkdir(destination, { recursive: true, mode: 0o700 })
    const directories = new Set<string>([destination])
    let extractedBytes = 0

    for (const item of entries) {
      const output = safeOutputPath(destination, item.relativePath)
      if (item.isDirectory) {
        await mkdir(output, { recursive: true, mode: 0o700 })
        directories.add(output)
        continue
      }
      const parent = path.dirname(output)
      await mkdir(parent, { recursive: true, mode: 0o700 })
      directories.add(parent)
      const data = item.entry.getData()
      extractedBytes += data.length
      if (extractedBytes > limits.maxExtractedBytes) {
        throw new GitHubSnapshotError('SNAPSHOT_TOO_LARGE', destination)
      }
      await writeFile(output, data, { mode: 0o400 })
      await chmod(output, 0o400)
    }

    for (const directory of [...directories].sort((a, b) => b.length - a.length)) {
      await chmod(directory, 0o500)
    }
    return {
      rootPath: destination,
      entryCount: entries.length,
      extractedBytes,
    }
  } catch (error) {
    await rm(destination, { recursive: true, force: true }).catch(() => undefined)
    if (error instanceof GitHubSnapshotError) throw error
    throw new GitHubSnapshotError('CORRUPT_ARCHIVE', destination)
  }
}

function validateEntries(
  archive: Buffer,
  destination: string,
  limits: SnapshotLimits,
): ValidEntry[] {
  let zip: AdmZip
  try {
    zip = new AdmZip(archive)
  } catch {
    throw new GitHubSnapshotError('CORRUPT_ARCHIVE', destination)
  }
  const rawEntries = zip.getEntries()
  if (rawEntries.length > limits.maxEntries) {
    throw new GitHubSnapshotError('SNAPSHOT_TOO_LARGE', destination)
  }

  const parsed = rawEntries.map((entry) => {
    const normalized = normalizeEntryName(entry.entryName, destination)
    validateEntryType(entry, destination)
    return { entry, normalized, segments: normalized.split('/').filter(Boolean) }
  })
  const topLevel = commonTopLevel(parsed.map((item) => item.segments))
  const seen = new Set<string>()
  let extractedBytes = 0

  return parsed.flatMap(({ entry, segments }) => {
    const stripped = topLevel ? segments.slice(1) : segments
    if (stripped.length === 0) return []
    const relativePath = stripped.join('/')
    const key = relativePath.toLowerCase()
    if (seen.has(key)) throw new GitHubSnapshotError('UNSAFE_ARCHIVE', destination)
    seen.add(key)
    extractedBytes += entry.header.size
    if (extractedBytes > limits.maxExtractedBytes) {
      throw new GitHubSnapshotError('SNAPSHOT_TOO_LARGE', destination)
    }
    safeOutputPath(destination, relativePath)
    return [{ entry, relativePath, isDirectory: entry.isDirectory }]
  })
}

function normalizeEntryName(name: string, destination: string): string {
  if (name.includes('\0')) throw new GitHubSnapshotError('UNSAFE_ARCHIVE', destination)
  const normalized = name.replace(/\\/g, '/').replace(/\/$/, '')
  if (
    !normalized ||
    normalized.startsWith('/') ||
    /^[A-Za-z]:/.test(normalized) ||
    normalized.split('/').some((segment) => !segment || segment === '.' || segment === '..')
  ) {
    throw new GitHubSnapshotError('UNSAFE_ARCHIVE', destination)
  }
  return normalized
}

function validateEntryType(entry: AdmZip.IZipEntry, destination: string) {
  const mode = (entry.attr >>> 16) & 0xffff
  const type = mode & 0o170000
  if (type !== 0 && type !== 0o100000 && type !== 0o040000) {
    throw new GitHubSnapshotError('UNSAFE_ARCHIVE', destination)
  }
}

function commonTopLevel(paths: string[][]): string | null {
  if (paths.length === 0) return null
  const first = paths[0][0]
  return paths.every((segments) => segments[0] === first) &&
    paths.some((segments) => segments.length > 1)
    ? first
    : null
}

function safeOutputPath(destination: string, relativePath: string): string {
  const root = path.resolve(destination)
  const output = path.resolve(root, relativePath)
  if (output === root || !output.startsWith(`${root}${path.sep}`)) {
    throw new GitHubSnapshotError('UNSAFE_ARCHIVE', destination)
  }
  return output
}
