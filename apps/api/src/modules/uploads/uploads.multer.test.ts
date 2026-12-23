import { describe, it, expect } from 'vitest'
import { Readable } from 'node:stream'
import type { Request, Response } from 'express'
import { upload } from './uploads.multer'

interface FilePart {
  filename: string
  content: string
  contentType: string
}

function buildMultipartBody(parts: FilePart[]): { body: Buffer; boundary: string } {
  const boundary = `----vitest${Date.now()}${Math.random().toString(16).slice(2)}`
  const chunks: Buffer[] = []
  for (const part of parts) {
    chunks.push(Buffer.from(`--${boundary}\r\n`))
    chunks.push(Buffer.from('Content-Disposition: form-data; name="files"; filename="'))
    chunks.push(Buffer.from(part.filename, 'utf8'))
    chunks.push(Buffer.from(`"\r\nContent-Type: ${part.contentType}\r\n\r\n`))
    chunks.push(Buffer.from(part.content, 'utf8'))
    chunks.push(Buffer.from('\r\n'))
  }
  chunks.push(Buffer.from(`--${boundary}--\r\n`))
  return { body: Buffer.concat(chunks), boundary }
}

function runMulter(parts: FilePart[]): Promise<Express.Multer.File[]> {
  const { body, boundary } = buildMultipartBody(parts)
  const req = new Readable({ read() {} }) as Readable & { headers: Record<string, string> }
  req.headers = {
    'content-type': `multipart/form-data; boundary=${boundary}`,
    'content-length': String(body.length),
  }
  req.push(body)
  req.push(null)
  return new Promise((resolve, reject) => {
    upload.array('files', 50)(req as unknown as Request, {} as Response, (err) => {
      if (err) return reject(err instanceof Error ? err : new Error(String(err)))
      resolve((req as unknown as { files: Express.Multer.File[] }).files)
    })
  })
}

describe('uploads multer config', () => {
  it('decodes non-ASCII (UTF-8) attachment filenames without mangling them', async () => {
    const filename = 'café-señoría-日本語-📎.pdf'
    const files = await runMulter([
      { filename, content: 'pdf-bytes', contentType: 'application/pdf' },
    ])
    expect(files).toHaveLength(1)
    expect(files[0].originalname).toBe(filename)
  })

  it('preserves plain ASCII attachment filenames', async () => {
    const filename = 'IMG-20240101-WA0001.jpg'
    const files = await runMulter([{ filename, content: 'jpg-bytes', contentType: 'image/jpeg' }])
    expect(files[0].originalname).toBe(filename)
  })

  it('keeps uploaded files in append order so position-based linking is stable', async () => {
    const names = ['first.txt', 'second.txt', 'third.txt']
    const files = await runMulter(
      names.map((filename) => ({ filename, content: filename, contentType: 'text/plain' })),
    )
    expect(files.map((f) => f.originalname)).toEqual(names)
  })
})
