import express from 'express'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

const storageMock = vi.hoisted(() => ({
  send: vi.fn(),
  uploadFile: vi.fn(),
}))
const svcMock = vi.hoisted(() => ({
  createAsset: vi.fn(),
  getAsset: vi.fn(),
  deleteAssetImage: vi.fn(),
  attachAssetImages: vi.fn(),
}))

vi.mock('../../../shared/lib/storage', () => ({
  R2_BUCKET: 'test-bucket',
  s3: { send: storageMock.send },
  uploadFile: storageMock.uploadFile,
}))

vi.mock('../assets.service', () => ({
  AssetsError: class AssetsError extends Error {
    code: string

    constructor(code: string, message: string) {
      super(message)
      this.code = code
    }
  },
  createAsset: svcMock.createAsset,
  getAsset: svcMock.getAsset,
  deleteAssetImage: svcMock.deleteAssetImage,
  attachAssetImages: svcMock.attachAssetImages,
  listAssets: vi.fn().mockResolvedValue([]),
  getAssetsByUser: vi.fn().mockResolvedValue([]),
  updateAsset: vi.fn(),
  assignAsset: vi.fn(),
  returnAsset: vi.fn(),
  setServiceState: vi.fn(),
  deleteAsset: vi.fn(),
}))

process.env.JWT_SECRET = 'test-jwt-secret'
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret'

let server: http.Server
let base: string
const ASSET_ID = '550e8400-e29b-41d4-a716-446655440000'
let generateAccessToken: typeof import('../../../shared/lib/tokens').generateAccessToken

beforeAll(async () => {
  ;({ generateAccessToken } = await import('../../../shared/lib/tokens'))
  const { assetsRouter } = await import('../assets.router')
  const app = express()
  app.use(express.json())
  app.use('/assets', assetsRouter)
  server = http.createServer(app)
  await new Promise<void>((resolve) => server.listen(0, resolve))
  const port = (server.address() as AddressInfo).port
  base = `http://127.0.0.1:${port}/assets`
})

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()))
})

beforeEach(() => {
  vi.clearAllMocks()
})

function token(role: string): string {
  return generateAccessToken({ userId: '11111111-1111-1111-1111-111111111111', role })
}

async function req(method: string, path: string, role?: string, body?: unknown) {
  const headers: Record<string, string> = { 'content-type': 'application/json' }
  if (role) headers.authorization = `Bearer ${token(role)}`
  const res = await fetch(`${base}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  return res
}

async function uploadImages(
  path: string,
  role: string | undefined,
  files: Array<{ body: string; type: string; name: string }>,
) {
  const form = new FormData()
  for (const file of files) {
    form.append('images', new Blob([file.body], { type: file.type }), file.name)
  }
  const headers: Record<string, string> = {}
  if (role) headers.authorization = `Bearer ${token(role)}`
  return fetch(`${base}${path}`, { method: 'POST', headers, body: form })
}

describe('assets router access and validation', () => {
  it('rejects unauthenticated requests with 401', async () => {
    expect((await req('GET', '/')).status).toBe(401)
    expect(
      (
        await uploadImages(`/${ASSET_ID}/images`, undefined, [
          { body: 'x', type: 'image/png', name: 'x.png' },
        ])
      ).status,
    ).toBe(401)
  })

  it('forbids BUILDER and CLIENT on list, create, and image routes', async () => {
    for (const role of ['BUILDER', 'CLIENT']) {
      expect((await req('GET', '/', role)).status).toBe(403)
      expect((await req('POST', '/', role, { name: 'Desk', type: 'FURNITURE' })).status).toBe(403)
      expect(
        (
          await uploadImages(`/${ASSET_ID}/images`, role, [
            { body: 'x', type: 'image/png', name: 'x.png' },
          ])
        ).status,
      ).toBe(403)
    }
  })

  it('accepts specifications and new asset types on create', async () => {
    svcMock.createAsset.mockResolvedValueOnce({ id: 'asset-1' })
    const res = await req('POST', '/', 'HR', {
      name: 'Main office AC',
      type: 'AIR_CONDITIONER',
      specifications: '1.5 ton inverter',
    })
    expect(res.status).toBe(201)
    expect(svcMock.createAsset).toHaveBeenCalledWith(
      '11111111-1111-1111-1111-111111111111',
      expect.objectContaining({
        type: 'AIR_CONDITIONER',
        specifications: '1.5 ton inverter',
      }),
    )
  })

  it('rejects server-owned fields on create', async () => {
    const res = await req('POST', '/', 'HR', {
      name: 'Desk',
      type: 'FURNITURE',
      status: 'ASSIGNED',
      createdById: '22222222-2222-2222-2222-222222222222',
    })
    expect(res.status).toBe(400)
    expect(svcMock.createAsset).not.toHaveBeenCalled()
  })

  it('rejects non-image uploads before storage is touched', async () => {
    const res = await uploadImages(`/${ASSET_ID}/images`, 'HR', [
      { body: 'not-an-image', type: 'text/plain', name: 'bad.txt' },
    ])
    expect(res.status).toBe(400)
    expect(storageMock.uploadFile).not.toHaveBeenCalled()
  })
})

describe('assets image upload rollback', () => {
  it('removes uploaded objects if the batch attach fails', async () => {
    storageMock.uploadFile
      .mockResolvedValueOnce({ storageKey: 'assets/one.png', storageUrl: 'assets/one.png' })
      .mockResolvedValueOnce({ storageKey: 'assets/two.png', storageUrl: 'assets/two.png' })
    svcMock.attachAssetImages.mockRejectedValueOnce(new Error('boom'))
    storageMock.send.mockResolvedValue({})

    const res = await uploadImages(`/${ASSET_ID}/images`, 'HR', [
      { body: 'one', type: 'image/png', name: 'one.png' },
      { body: 'two', type: 'image/png', name: 'two.png' },
    ])

    expect(res.status).toBe(500)
    expect(svcMock.attachAssetImages).toHaveBeenCalledWith(
      ASSET_ID,
      expect.arrayContaining([
        expect.objectContaining({ fileName: 'one.png', storageKey: 'assets/one.png' }),
        expect.objectContaining({ fileName: 'two.png', storageKey: 'assets/two.png' }),
      ]),
    )
    expect(svcMock.deleteAssetImage).not.toHaveBeenCalled()
    expect(storageMock.send).toHaveBeenCalledTimes(2)
  })

  it('returns success when storage cleanup fails after deleting an image row', async () => {
    svcMock.deleteAssetImage.mockResolvedValueOnce({
      imageId: '550e8400-e29b-41d4-a716-446655440001',
      storageKey: 'assets/one.png',
    })
    storageMock.send.mockRejectedValueOnce(new Error('r2 down'))

    const res = await req(
      'DELETE',
      `/${ASSET_ID}/images/550e8400-e29b-41d4-a716-446655440001`,
      'HR',
    )

    expect(res.status).toBe(200)
    expect(svcMock.deleteAssetImage).toHaveBeenCalledWith(
      ASSET_ID,
      '550e8400-e29b-41d4-a716-446655440001',
    )
  })
})
