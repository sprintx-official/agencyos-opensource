import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest'

// IMPORTANT: mock the storage module BEFORE importing the service so the service
// picks up our stub, not the real R2 uploader.
vi.mock('../../shared/lib/storage', () => ({
  uploadFile: vi.fn(async (_buf: Buffer, fileName: string, _mime: string) => ({
    storageKey: `test/${Date.now()}/${fileName}`,
    storageUrl: `https://test-r2.local/${fileName}`,
  })),
  s3: { send: vi.fn() },
  R2_BUCKET: 'test-bucket',
}))

import AdmZip from 'adm-zip'
import { prisma } from '../../shared/lib/prisma'
import { importDocsFromZip } from './docs.import.service'
import { requireId } from '../../shared/lib/test-cleanup-guard'

function makeZip(entries: Record<string, string | Buffer>): Buffer {
  const zip = new AdmZip()
  for (const [p, c] of Object.entries(entries)) {
    zip.addFile(p, typeof c === 'string' ? Buffer.from(c, 'utf-8') : c)
  }
  return zip.toBuffer()
}

let testUserId: string

beforeAll(async () => {
  const user = await prisma.user.create({
    data: {
      email: `import-test-${Date.now()}@test.local`,
      firstName: 'Import',
      lastName: 'Test',
      role: 'OWNER',
      passwordHash: 'x',
    },
  })
  testUserId = user.id
})

afterAll(async () => {
  // Clean up docs (cascades to attachments via docId FK onDelete: SetNull, so null them)
  await prisma.attachment.deleteMany({ where: { uploadedById: requireId(testUserId) } })
  await prisma.doc.deleteMany({ where: { createdById: requireId(testUserId) } })
  await prisma.user.delete({ where: { id: testUserId } })
  await prisma.$disconnect()
})

describe('importDocsFromZip', () => {
  it('imports a simple root + child tree', async () => {
    const buf = makeZip({
      'Root.md': '# Root\n\nroot body',
      'Root/Child.md': '# Child\n\nchild body',
    })
    const result = await importDocsFromZip(buf, { userId: testUserId })

    expect(result.createdDocIds).toHaveLength(2)
    expect(result.skipped).toHaveLength(0)

    const rootDoc = await prisma.doc.findFirst({
      where: { title: 'Root', createdById: testUserId },
      include: { children: true },
    })
    expect(rootDoc).toBeTruthy()
    expect(rootDoc!.children).toHaveLength(1)
    expect(rootDoc!.children[0].title).toBe('Child')
    expect(rootDoc!.content).toContain('root body')
    const revisions = await prisma.richTextRevision.findMany({
      where: { docId: { in: result.createdDocIds } },
      include: { contributors: true },
    })
    expect(revisions).toHaveLength(2)
    expect(revisions.every((revision: { trigger: string }) => revision.trigger === 'IMPORT')).toBe(
      true,
    )
    expect(
      revisions.every((revision: { contributors: Array<{ userId: string }> }) =>
        revision.contributors.some(
          (contributor: { userId: string }) => contributor.userId === testUserId,
        ),
      ),
    ).toBe(true)
  })

  it('nests imported tree under a supplied parent doc', async () => {
    const parent = await prisma.doc.create({
      data: {
        title: 'Parent',
        createdById: testUserId,
        lastEditedById: testUserId,
      },
    })
    const buf = makeZip({ 'Imported.md': '# Imported\nx' })
    const result = await importDocsFromZip(buf, { userId: testUserId, parentId: parent.id })
    expect(result.createdDocIds).toHaveLength(1)
    const imported = await prisma.doc.findUnique({ where: { id: result.createdDocIds[0] } })
    expect(imported!.parentId).toBe(parent.id)
  })

  it('flattens depth overflow to the deepest valid ancestor', async () => {
    const buf = makeZip({
      'A.md': '# A',
      'A/B.md': '# B',
      'A/B/C.md': '# C',
      'A/B/C/D.md': '# D', // overflow: would be DB depth 4; flattens to B at depth 3
      'A/B/C/D/E.md': '# E', // overflow: would be DB depth 4 (under flattened D@3); flattens to B at depth 3
    })
    const result = await importDocsFromZip(buf, { userId: testUserId })
    expect(result.createdDocIds).toHaveLength(5)
    expect(result.warnings.some((w) => w.toLowerCase().includes('flatten'))).toBe(true)

    const [d, e, b] = await Promise.all([
      prisma.doc.findFirst({
        where: { title: 'D', createdById: testUserId },
        include: { parent: true },
      }),
      prisma.doc.findFirst({
        where: { title: 'E', createdById: testUserId },
        include: { parent: true },
      }),
      prisma.doc.findFirst({
        where: { title: 'B', createdById: testUserId },
        include: { children: true },
      }),
    ])
    expect(d!.parent!.title).toBe('B') // D overflowed, attached to B
    expect(e!.parent!.title).toBe('B') // E overflowed, attached to B
    expect(b!.children.some((c: { title: string }) => c.title === 'C')).toBe(true)
    expect(b!.children.some((c: { title: string }) => c.title === 'D')).toBe(true)
    expect(b!.children.some((c: { title: string }) => c.title === 'E')).toBe(true)
  })
})
