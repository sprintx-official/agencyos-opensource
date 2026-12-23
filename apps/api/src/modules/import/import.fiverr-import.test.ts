import { describe, expect, it, vi } from 'vitest'
import {
  downloadFiverrFile,
  isAllowedFiverrFileUrl,
  REMOTE_IMPORT_FILE_MAX_BYTES,
  RemoteFileError,
  safeImportFileName,
} from './import.remote-file'
import { buildFiverrMessageDrafts, WITHHELD_BY_FIVERR } from './import.fiverr-messages'

function response(status: number, body: Uint8Array | null, headers: Record<string, string> = {}) {
  return new Response(body, { status, headers })
}

describe('isAllowedFiverrFileUrl', () => {
  it('accepts https Fiverr hosts only', () => {
    expect(isAllowedFiverrFileUrl('https://fiverr.com/a.png')).toBe(true)
    expect(isAllowedFiverrFileUrl('https://files.fiverr.com/a.png')).toBe(true)
    expect(isAllowedFiverrFileUrl('https://fiverr-res.cloudinary.com/a.png')).toBe(true)
    expect(isAllowedFiverrFileUrl('http://files.fiverr.com/a.png')).toBe(false)
    expect(isAllowedFiverrFileUrl('https://evilfiverr.com/a.png')).toBe(false)
    expect(isAllowedFiverrFileUrl('https://fiverr.com.evil.io/a.png')).toBe(false)
    expect(isAllowedFiverrFileUrl('https://169.254.169.254/latest')).toBe(false)
    expect(isAllowedFiverrFileUrl('https://files.fiverr.com:8443/a.png')).toBe(false)
    expect(isAllowedFiverrFileUrl('not a url')).toBe(false)
  })
})

describe('downloadFiverrFile', () => {
  it('returns the bytes and content type', async () => {
    const fetchImpl = vi.fn(async () =>
      response(200, new Uint8Array([1, 2, 3]), { 'content-type': 'image/png; charset=binary' }),
    )
    const out = await downloadFiverrFile('https://files.fiverr.com/a.png', fetchImpl as never)
    expect(out.buffer).toEqual(Buffer.from([1, 2, 3]))
    expect(out.mimeType).toBe('image/png')
  })

  it('follows redirects that stay on Fiverr', async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(response(302, null, { location: 'https://cdn.fiverr.com/b.png' }))
      .mockResolvedValueOnce(response(200, new Uint8Array([9])))
    const out = await downloadFiverrFile('https://files.fiverr.com/a.png', fetchImpl)
    expect(out.buffer).toEqual(Buffer.from([9]))
    expect(fetchImpl).toHaveBeenLastCalledWith('https://cdn.fiverr.com/b.png', expect.anything())
  })

  it('refuses a redirect off Fiverr without fetching it', async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(response(302, null, { location: 'http://10.0.0.5/secret' }))
    await expect(downloadFiverrFile('https://files.fiverr.com/a', fetchImpl)).rejects.toThrow(
      RemoteFileError,
    )
    expect(fetchImpl).toHaveBeenCalledTimes(1)
  })

  it('refuses files over the size cap', async () => {
    const big = new Uint8Array(REMOTE_IMPORT_FILE_MAX_BYTES + 1)
    const fetchImpl = vi.fn(async () => response(200, big))
    await expect(
      downloadFiverrFile('https://files.fiverr.com/a', fetchImpl as never),
    ).rejects.toThrow(/over 25 MB/)
  })

  it('reports a failed download', async () => {
    const fetchImpl = vi.fn(async () => response(403, new Uint8Array([1])))
    await expect(
      downloadFiverrFile('https://files.fiverr.com/a', fetchImpl as never),
    ).rejects.toThrow('Download failed (403)')
  })
})

describe('safeImportFileName', () => {
  it('drops folders from the name', () => {
    expect(safeImportFileName('../../etc/passwd')).toBe('passwd')
    expect(safeImportFileName('C:\\x\\logo.png')).toBe('logo.png')
    expect(safeImportFileName('  ')).toBe('file')
  })
})

describe('buildFiverrMessageDrafts', () => {
  it('orders by time and keeps the Fiverr id', () => {
    const drafts = buildFiverrMessageDrafts([
      { id: 'b', senderUsername: 'client1', text: 'second', sentAt: '2026-12-02T00:00:00Z' },
      { id: 'a', senderUsername: 'seller1', text: 'first', sentAt: '2026-12-01T00:00:00Z' },
    ])
    expect(drafts.map((d) => d.input.externalMessageId)).toEqual(['a', 'b'])
    expect(drafts[0].input).toMatchObject({
      senderName: 'seller1',
      content: 'first',
      platform: 'FIVERR',
      messageType: 'TEXT',
      sentAt: '2026-12-01T00:00:00.000Z',
    })
  })

  it('lists downloadable files before ones Fiverr will not share', () => {
    const [draft] = buildFiverrMessageDrafts([
      {
        id: 'f',
        senderUsername: 'client1',
        text: null,
        sentAt: '2026-12-01T00:00:00Z',
        files: [
          { name: 'hidden.zip' },
          { name: 'logo.png', url: 'https://files.fiverr.com/logo.png' },
        ],
      },
    ])
    expect(draft.input.attachmentRefs).toEqual(['logo.png', 'hidden.zip'])
    expect(draft.downloadable.map((f) => f.name)).toEqual(['logo.png'])
    expect(draft.input.messageType).toBe('FILE')
    expect(draft.input.content).toBe('')
  })

  it('marks a withheld message without guessing it', () => {
    const [draft] = buildFiverrMessageDrafts([
      { id: 'w', senderUsername: 'client1', text: null, sentAt: '2026-12-01T00:00:00Z' },
    ])
    expect(draft.input.content).toBe(WITHHELD_BY_FIVERR)
  })
})
