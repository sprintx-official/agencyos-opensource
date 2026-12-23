import { describe, expect, it, vi } from 'vitest'
import { replacePortfolioAsset } from './portfolio-assets.service'

const file = {
  buffer: Buffer.from('portfolio-image'),
  originalname: 'cover.png',
  mimetype: 'image/png',
  size: 15,
}

function dependencies(
  transaction: () => Promise<{
    asset: { id: string; attachmentId?: string }
    old: { attachmentId: string; attachment: { storageKey: string } } | null
  }>,
) {
  return {
    database: {
      portfolioEntry: { findUnique: vi.fn().mockResolvedValue({ id: 'entry-1' }) },
      $transaction: vi.fn(transaction),
      attachment: { delete: vi.fn().mockResolvedValue({}) },
    },
    upload: vi.fn().mockResolvedValue({ storageKey: 'portfolio/new.png', storageUrl: 'new.png' }),
    removeObject: vi.fn().mockResolvedValue(undefined),
    enqueueExtraction: vi.fn().mockResolvedValue(undefined),
  }
}

describe('portfolio asset replacement', () => {
  it('rejects a PDF cover image before uploading', async () => {
    const deps = dependencies(async () => ({ asset: { id: 'unused' }, old: null }))

    await expect(
      replacePortfolioAsset(
        'user-1',
        'entry-1',
        'COVER_IMAGE',
        { ...file, originalname: 'cover.pdf', mimetype: 'application/pdf' },
        null,
        deps,
      ),
    ).rejects.toMatchObject({ code: 'VALIDATION' })
    expect(deps.upload).not.toHaveBeenCalled()
  })

  it('removes the newly uploaded object when the transaction fails', async () => {
    const deps = dependencies(async () => {
      throw new Error('database unavailable')
    })

    await expect(
      replacePortfolioAsset('user-1', 'entry-1', 'COVER_IMAGE', file, 'Cover', deps),
    ).rejects.toThrow('database unavailable')
    expect(deps.removeObject).toHaveBeenCalledWith('portfolio/new.png')
  })

  it('queues extraction only for a committed case study', async () => {
    const old = null
    const deps = dependencies(async () => ({ asset: { id: 'asset-1' }, old }))

    await replacePortfolioAsset(
      'user-1',
      'entry-1',
      'CASE_STUDY',
      { ...file, originalname: 'study.pdf', mimetype: 'application/pdf' },
      null,
      deps,
    )

    expect(deps.enqueueExtraction).toHaveBeenCalledWith(
      expect.objectContaining({ storageKey: 'portfolio/new.png', mimeType: 'application/pdf' }),
    )
  })

  it('requires alt text for case-study images', async () => {
    const deps = dependencies(async () => ({ asset: { id: 'unused' }, old: null }))

    await expect(
      replacePortfolioAsset('user-1', 'entry-1', 'GALLERY', file, '  ', deps),
    ).rejects.toMatchObject({ code: 'VALIDATION' })
    expect(deps.upload).not.toHaveBeenCalled()
  })

  it('appends gallery images after the last position instead of replacing', async () => {
    const tx = {
      portfolioAsset: {
        findUnique: vi.fn(),
        findFirst: vi.fn().mockResolvedValue({ position: 2 }),
        upsert: vi.fn(),
        create: vi.fn().mockResolvedValue({ id: 'asset-3' }),
      },
      attachment: { create: vi.fn().mockResolvedValue({ id: 'attachment-3' }) },
    }
    const deps = dependencies(async () => ({ asset: { id: 'unused' }, old: null }))
    deps.database.$transaction = vi.fn(async (operation: (value: typeof tx) => unknown) =>
      operation(tx),
    ) as never

    await replacePortfolioAsset('user-1', 'entry-1', 'GALLERY', file, 'Dashboard screen', deps)

    expect(tx.portfolioAsset.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ role: 'GALLERY', position: 3, altText: 'Dashboard screen' }),
    })
    expect(tx.portfolioAsset.upsert).not.toHaveBeenCalled()
    expect(deps.removeObject).not.toHaveBeenCalled()
  })
})
