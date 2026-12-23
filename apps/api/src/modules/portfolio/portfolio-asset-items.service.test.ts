import { describe, expect, it, vi } from 'vitest'
import {
  deletePortfolioAsset,
  reorderPortfolioGallery,
  rotatePortfolioShareToken,
} from './portfolio-asset-items.service'

function dependencies(gallery: string[] = ['g1', 'g2']) {
  const tx = {
    portfolioAsset: {
      findMany: vi.fn().mockResolvedValue(gallery.map((id) => ({ id }))),
      update: vi.fn().mockResolvedValue({}),
      delete: vi.fn().mockResolvedValue({}),
    },
    attachment: { delete: vi.fn().mockResolvedValue({}) },
  }
  return {
    tx,
    deps: {
      database: {
        ...tx,
        portfolioEntry: {
          findUnique: vi.fn().mockResolvedValue({ id: 'entry-1', status: 'PUBLISHED' }),
          update: vi.fn().mockResolvedValue({ shareToken: 'new-token' }),
        },
        portfolioAsset: {
          ...tx.portfolioAsset,
          findFirst: vi.fn().mockResolvedValue({
            id: 'g1',
            portfolioId: 'entry-1',
            role: 'GALLERY',
            position: 0,
            attachmentId: 'attachment-1',
            attachment: { storageKey: 'portfolio/g1.webp' },
          }),
        },
        $transaction: vi.fn(async (operation: (value: typeof tx) => unknown) => operation(tx)),
      },
      removeObject: vi.fn().mockResolvedValue(undefined),
      rebuild: vi.fn(),
    },
  }
}

describe('portfolio asset items', () => {
  it('rejects a gallery reorder that does not list every image exactly once', async () => {
    const { deps, tx } = dependencies()

    await expect(reorderPortfolioGallery('entry-1', ['g1'], deps as never)).rejects.toMatchObject({
      code: 'VALIDATION',
    })
    await expect(
      reorderPortfolioGallery('entry-1', ['g1', 'other'], deps as never),
    ).rejects.toMatchObject({ code: 'VALIDATION' })
    expect(tx.portfolioAsset.update).not.toHaveBeenCalled()
  })

  it('reorders in two phases so positions never collide', async () => {
    const { deps, tx } = dependencies()

    await reorderPortfolioGallery('entry-1', ['g2', 'g1'], deps as never)

    expect(tx.portfolioAsset.update.mock.calls.map(([args]) => args)).toEqual([
      { where: { id: 'g2' }, data: { position: -1 } },
      { where: { id: 'g1' }, data: { position: -2 } },
      { where: { id: 'g2' }, data: { position: 0 } },
      { where: { id: 'g1' }, data: { position: 1 } },
    ])
    expect(deps.rebuild).toHaveBeenCalledTimes(1)
  })

  it('deletes the asset, its attachment and the stored object', async () => {
    const { deps, tx } = dependencies()

    await deletePortfolioAsset('entry-1', 'g1', deps as never)

    expect(tx.portfolioAsset.delete).toHaveBeenCalledWith({ where: { id: 'g1' } })
    expect(tx.attachment.delete).toHaveBeenCalledWith({ where: { id: 'attachment-1' } })
    expect(deps.removeObject).toHaveBeenCalledWith('portfolio/g1.webp')
  })

  it('rotates the share token server side', async () => {
    const { deps } = dependencies()

    await expect(rotatePortfolioShareToken('entry-1', deps as never)).resolves.toEqual({
      shareToken: 'new-token',
    })
    const [{ data }] = deps.database.portfolioEntry.update.mock.calls[0] as [
      { data: { shareToken: string } },
    ]
    expect(data.shareToken).toMatch(/^[0-9a-f]{32}$/)
  })
})
