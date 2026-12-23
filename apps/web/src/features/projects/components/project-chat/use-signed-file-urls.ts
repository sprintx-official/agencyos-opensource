import { useEffect, useRef, useState } from 'react'
import { api } from '@/shared/lib/api'

interface RawFile {
  fileId: string
  previewUrl?: string | null
  storageUrl?: string | null
}

const ATTACHMENT_ID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

function shouldFetchSignedFileUrl(file: RawFile, fetchedUrls: Record<string, string>): boolean {
  if (!ATTACHMENT_ID_RE.test(file.fileId)) return false
  if (file.previewUrl || file.storageUrl) return false
  return !Object.prototype.hasOwnProperty.call(fetchedUrls, file.fileId)
}

export function selectFilesNeedingSignedUrls(
  rawFiles: RawFile[],
  fetchedUrls: Record<string, string>,
): RawFile[] {
  return rawFiles.filter((file) => shouldFetchSignedFileUrl(file, fetchedUrls))
}

export function useSignedFileUrls(rawFiles: RawFile[]): Record<string, string> {
  const [urlMap, setUrlMap] = useState<Record<string, string>>({})
  const urlMapRef = useRef(urlMap)
  urlMapRef.current = urlMap
  const rawFilesRef = useRef(rawFiles)
  rawFilesRef.current = rawFiles

  const fileIdsKey = rawFiles
    .map((f) => f.fileId)
    .sort()
    .join(',')

  useEffect(() => {
    if (!fileIdsKey) return
    let cancelled = false

    async function fetchMissing() {
      const needed = selectFilesNeedingSignedUrls(rawFilesRef.current, urlMapRef.current)
      if (needed.length === 0) return

      const results = await Promise.all(
        needed.map(async (f) => {
          try {
            const r = await api.get<{ data: { previewUrl: string } }>(`/files/${f.fileId}/preview`)
            return [f.fileId, r.data.data.previewUrl] as const
          } catch {
            return [f.fileId, ''] as const
          }
        }),
      )

      if (!cancelled) {
        setUrlMap((prev) => ({ ...prev, ...Object.fromEntries(results) }))
      }
    }

    fetchMissing()
    return () => {
      cancelled = true
    }
  }, [fileIdsKey])

  return urlMap
}
