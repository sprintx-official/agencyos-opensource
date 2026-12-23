import {
  GetObjectCommand,
  ListObjectsV2Command,
  DeleteObjectsCommand,
  type ListObjectsV2CommandOutput,
} from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { s3, R2_BUCKET } from '../../shared/lib/storage'

function bundleRootForAttachment(attachmentId: string): string {
  return `extractions/${attachmentId}/`
}

export function bundleKey(attachmentId: string, relativePath: string): string {
  if (relativePath.startsWith('/')) relativePath = relativePath.slice(1)
  return `${bundleRootForAttachment(attachmentId)}${relativePath}`
}

export async function deleteBundle(attachmentId: string): Promise<void> {
  const Prefix = bundleRootForAttachment(attachmentId)
  let ContinuationToken: string | undefined = undefined
  do {
    const list: ListObjectsV2CommandOutput = await s3.send(
      new ListObjectsV2Command({ Bucket: R2_BUCKET, Prefix, ContinuationToken }),
    )
    const objects = (list.Contents ?? []).filter((o) => !!o.Key).map((o) => ({ Key: o.Key! }))
    if (objects.length > 0) {
      await s3.send(new DeleteObjectsCommand({ Bucket: R2_BUCKET, Delete: { Objects: objects } }))
    }
    ContinuationToken = list.IsTruncated ? list.NextContinuationToken : undefined
  } while (ContinuationToken)
}

export async function presignBundleObject(
  attachmentId: string,
  relativePath: string,
  expiresInSec = 3600,
): Promise<string> {
  return getSignedUrl(
    s3,
    new GetObjectCommand({ Bucket: R2_BUCKET, Key: bundleKey(attachmentId, relativePath) }),
    { expiresIn: expiresInSec },
  )
}

// allowPartial=true returns the first maxBytes instead of null on overflow (used by the FTS indexer)
async function readBundleObject(
  attachmentId: string,
  relativePath: string,
  maxBytes: number,
  allowPartial = false,
): Promise<Buffer | null> {
  const releaseConnection = new AbortController()
  try {
    const obj = await s3.send(
      new GetObjectCommand({ Bucket: R2_BUCKET, Key: bundleKey(attachmentId, relativePath) }),
      { abortSignal: releaseConnection.signal },
    )
    if (!obj.Body) return null
    const chunks: Buffer[] = []
    let total = 0
    for await (const c of obj.Body as AsyncIterable<Uint8Array>) {
      total += c.byteLength
      if (total > maxBytes) {
        if (!allowPartial) return null
        const overshoot = total - maxBytes
        chunks.push(Buffer.from(c.slice(0, c.byteLength - overshoot)))
        return Buffer.concat(chunks)
      }
      chunks.push(Buffer.from(c))
    }
    return Buffer.concat(chunks)
  } catch {
    return null
  } finally {
    releaseConnection.abort()
  }
}

// 4MB matches the MCP transport budget for text payloads.
export async function getBundleObjectText(
  attachmentId: string,
  relativePath: string,
  maxBytes = 4 * 1024 * 1024,
  allowPartial = false,
): Promise<string | null> {
  const buf = await readBundleObject(attachmentId, relativePath, maxBytes, allowPartial)
  return buf ? buf.toString('utf-8') : null
}

export async function getBundleObjectBytes(
  attachmentId: string,
  relativePath: string,
  maxBytes = 10 * 1024 * 1024,
): Promise<Buffer | null> {
  return readBundleObject(attachmentId, relativePath, maxBytes)
}
