import { describe, it, expect } from 'vitest'
import AdmZip from 'adm-zip'
import { parseDocmostZip } from './docs.import.parser'

function makeZip(entries: Record<string, string | Buffer>): Buffer {
  const zip = new AdmZip()
  for (const [path, content] of Object.entries(entries)) {
    zip.addFile(path, typeof content === 'string' ? Buffer.from(content, 'utf-8') : content)
  }
  return zip.toBuffer()
}

describe('parseDocmostZip', () => {
  it('returns an empty tree for an empty zip', () => {
    const buf = makeZip({})
    const tree = parseDocmostZip(buf)
    expect(tree).toEqual({ roots: [], warnings: [] })
  })

  it('parses a single root-level .md into one node', () => {
    const buf = makeZip({ 'Hello.md': '# Hello\n\nBody' })
    const tree = parseDocmostZip(buf)
    expect(tree.roots).toHaveLength(1)
    expect(tree.roots[0]).toMatchObject({
      title: 'Hello',
      markdown: 'Body', // leading `# Hello` matching filename is stripped
      imageRefs: [],
      children: [],
    })
  })

  it('attaches children from a sibling folder', () => {
    const buf = makeZip({
      'Root.md': '# Root',
      'Root/Child A.md': '# Child A\n\nA body',
      'Root/Child B.md': '# Child B',
    })
    const tree = parseDocmostZip(buf)
    expect(tree.roots).toHaveLength(1)
    expect(tree.roots[0].title).toBe('Root')
    const titles = tree.roots[0].children.map((c) => c.title).sort()
    expect(titles).toEqual(['Child A', 'Child B'])
  })

  it('attaches grandchildren (two levels)', () => {
    const buf = makeZip({
      'Root.md': '# Root',
      'Root/Child.md': '# Child',
      'Root/Child/Grand.md': '# Grand',
    })
    const tree = parseDocmostZip(buf)
    expect(tree.roots[0].children[0].children[0].title).toBe('Grand')
  })

  it('synthesizes an empty parent when folder exists without sibling .md', () => {
    const buf = makeZip({
      'Orphan/Child.md': '# Child',
    })
    const tree = parseDocmostZip(buf)
    expect(tree.roots).toHaveLength(1)
    expect(tree.roots[0]).toMatchObject({ title: 'Orphan', markdown: '' })
    expect(tree.roots[0].children[0].title).toBe('Child')
  })

  it('attaches image refs referenced by a doc', () => {
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47])
    const buf = makeZip({
      'Page.md': '![alt](files/abc/image.png)',
      'files/abc/image.png': png,
    })
    const tree = parseDocmostZip(buf)
    expect(tree.roots[0].imageRefs).toHaveLength(1)
    expect(tree.roots[0].imageRefs[0]).toMatchObject({
      relPath: 'files/abc/image.png',
      mime: 'image/png',
    })
    expect(tree.roots[0].imageRefs[0].buffer.equals(png)).toBe(true)
  })

  it('warns when markdown references a missing image', () => {
    const buf = makeZip({ 'Page.md': '![alt](files/missing.png)' })
    const tree = parseDocmostZip(buf)
    expect(tree.roots[0].imageRefs).toHaveLength(0)
    expect(tree.warnings.some((w) => w.includes('missing.png'))).toBe(true)
  })

  it('warns and drops images larger than 50 MB', () => {
    const big = Buffer.alloc(51 * 1024 * 1024)
    const buf = makeZip({
      'Page.md': '![](files/big.png)',
      'files/big.png': big,
    })
    const tree = parseDocmostZip(buf)
    expect(tree.roots[0].imageRefs).toHaveLength(0)
    expect(tree.warnings.some((w) => w.includes('exceeds 50 MB'))).toBe(true)
  })
})
