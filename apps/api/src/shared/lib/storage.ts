import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { randomUUID } from 'crypto'
import path from 'path'

export const s3 = new S3Client({
  region: 'auto',
  endpoint: process.env.R2_ENDPOINT!,
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY_ID!,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
  },
  requestHandler: {
    connectionTimeout: 10_000,
    requestTimeout: 120_000,
    httpsAgent: { maxSockets: 100, keepAlive: true },
  },
})

export const R2_BUCKET = process.env.R2_BUCKET_NAME!

export async function uploadFile(
  buffer: Buffer,
  originalName: string,
  mimeType: string,
  folder = 'attachments',
): Promise<{ storageKey: string; storageUrl: string }> {
  const ext = path.extname(originalName)
  const storageKey = `${folder}/${randomUUID()}${ext}`

  await s3.send(
    new PutObjectCommand({
      Bucket: R2_BUCKET,
      Key: storageKey,
      Body: buffer,
      ContentType: mimeType,
    }),
  )

  return { storageKey, storageUrl: storageKey }
}

export async function getPresignedUrl(
  storageKey: string,
  mimeType?: string,
  expiresIn = 604800,
): Promise<string> {
  const command = new GetObjectCommand({
    Bucket: R2_BUCKET,
    Key: storageKey,
    ...(mimeType && { ResponseContentType: mimeType }),
  })
  return getSignedUrl(s3, command, { expiresIn })
}

export async function deleteStorageObject(storageKey: string): Promise<void> {
  await s3.send(new DeleteObjectCommand({ Bucket: R2_BUCKET, Key: storageKey }))
}
