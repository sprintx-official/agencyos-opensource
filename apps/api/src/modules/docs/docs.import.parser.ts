import AdmZip from 'adm-zip'

interface ImageRef {
  relPath: string
  buffer: Buffer
  mime: string
}

export interface ImportNode {
  title: string
  markdown: string
  imageRefs: ImageRef[]
  children: ImportNode[]
}

export interface ImportTree {
  roots: ImportNode[]
  warnings: string[]
}

interface ParseCtx {
  mdByPath: Map<string, AdmZip.IZipEntry>
  dirPaths: Set<string>
  zip: AdmZip
  entryByNormPath: Map<string, AdmZip.IZipEntry>
  visited: Set<string>
  warnings: string[]
}

const MAX_IMAGE_BYTES = 50 * 1024 * 1024
const MIME_BY_EXT: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
}

function normalizePath(p: string): string {
  return p.replace(/\/+/g, '/').replace(/^\//, '')
}

function safeDecodeURIComponent(s: string): string {
  try {
    return decodeURIComponent(s)
  } catch {
    return s
  }
}

export function parseDocmostZip(buf: Buffer): ImportTree {
  const zip = new AdmZip(buf)
  const entries = zip.getEntries()
  const warnings: string[] = []

  const mdEntries = entries.filter((e) => !e.isDirectory && e.entryName.endsWith('.md'))
  const mdByPath = new Map(mdEntries.map((e) => [e.entryName, e]))

  const entryByNormPath = new Map<string, AdmZip.IZipEntry>()
  for (const e of entries) {
    if (e.isDirectory) continue
    entryByNormPath.set(normalizePath(e.entryName), e)
  }

  const dirPaths = new Set<string>()
  for (const e of entries) {
    const parts = e.entryName.split('/')
    for (let i = 1; i < parts.length; i++) {
      // Skip dir paths that have any empty segment (double slashes etc).
      if (parts.slice(0, i).some((p) => p === '')) continue
      dirPaths.add(parts.slice(0, i).join('/'))
    }
  }
  dirPaths.delete('')

  const rootMd = mdEntries.filter((e) => !e.entryName.includes('/'))
  const rootDirNames = [...dirPaths].filter((d) => !d.includes('/'))

  const ctx: ParseCtx = {
    mdByPath,
    dirPaths,
    zip,
    entryByNormPath,
    visited: new Set<string>(),
    warnings,
  }
  const roots: ImportNode[] = []

  for (const entry of rootMd) {
    roots.push(buildNode(entry.entryName, ctx))
  }
  for (const dirName of rootDirNames) {
    if (!mdByPath.has(`${dirName}.md`)) {
      roots.push(buildSynthesizedNode(dirName, ctx))
    }
  }

  return { roots, warnings }
}

function buildNode(mdPath: string, ctx: ParseCtx): ImportNode {
  ctx.visited.add(mdPath)
  const entry = ctx.mdByPath.get(mdPath)!
  const title = basenameWithoutExt(mdPath)
  const raw = entry.getData().toString('utf-8')
  const markdown = stripLeadingTitle(raw, title)
  const imageRefs = extractImageRefs(markdown, mdPath, ctx)

  const childDir = mdPath.replace(/\.md$/, '')
  const children = collectChildren(childDir, ctx)

  return { title, markdown, imageRefs, children }
}

function buildSynthesizedNode(dirPath: string, ctx: ParseCtx): ImportNode {
  const title = dirPath.split('/').pop() || dirPath
  ctx.warnings.push(`Synthesized empty parent doc for folder "${dirPath}" (no sibling .md)`)
  const children = collectChildren(dirPath, ctx)
  return { title, markdown: '', imageRefs: [], children }
}

function collectChildren(dirPath: string, ctx: ParseCtx): ImportNode[] {
  const children: ImportNode[] = []

  for (const [mdPath] of ctx.mdByPath) {
    if (ctx.visited.has(mdPath)) continue
    const parent = mdPath.substring(0, mdPath.lastIndexOf('/'))
    if (parent === dirPath) {
      children.push(buildNode(mdPath, ctx))
    }
  }

  // Synthesized children: direct subdirs of dirPath that don't have a sibling .md.
  for (const d of ctx.dirPaths) {
    if (!d.startsWith(`${dirPath}/`)) continue
    const rest = d.slice(dirPath.length + 1)
    if (rest.includes('/')) continue
    if (ctx.mdByPath.has(`${d}.md`)) continue
    // Docmost reserves "files/" at every level for attachment storage; skip it when treating subdirs as child pages.
    if (d.endsWith('/files') || d.includes('/files/')) continue
    children.push(buildSynthesizedNode(d, ctx))
  }

  return children
}

function extractImageRefs(markdown: string, mdPath: string, ctx: ParseCtx): ImageRef[] {
  const imageRe = /!\[[^\]]*\]\(([^)]+)\)/g
  const refs: ImageRef[] = []
  const seen = new Set<string>()
  const docDir = mdPath.includes('/') ? mdPath.substring(0, mdPath.lastIndexOf('/')) : ''

  for (const match of markdown.matchAll(imageRe)) {
    const href = safeDecodeURIComponent(match[1].trim())
    if (/^https?:\/\//i.test(href)) continue
    if (seen.has(href)) continue
    seen.add(href)

    const candidates = [docDir ? `${docDir}/${href}` : href, href].map((c) => normalizePath(c))
    const entry = candidates
      .map((c) => ctx.entryByNormPath.get(c))
      .find((e): e is AdmZip.IZipEntry => !!e)
    if (!entry) {
      ctx.warnings.push(`Image not found in zip: ${href} (referenced from ${mdPath})`)
      continue
    }
    const data = entry.getData()
    if (data.length > MAX_IMAGE_BYTES) {
      ctx.warnings.push(`Image exceeds 50 MB — dropped: ${href}`)
      continue
    }
    const ext = (href.match(/\.[a-z0-9]+$/i)?.[0] || '').toLowerCase()
    const mime = MIME_BY_EXT[ext] || 'application/octet-stream'
    refs.push({ relPath: href, buffer: data, mime })
  }
  return refs
}

function basenameWithoutExt(path: string): string {
  const base = path.split('/').pop() || ''
  return base.replace(/\.md$/, '')
}

function stripLeadingTitle(markdown: string, title: string): string {
  const lines = markdown.split('\n')
  if (lines.length === 0) return markdown
  const first = lines[0].trim()
  if (first === `# ${title}` || first === `#${title}`) {
    let i = 1
    while (i < lines.length && lines[i].trim() === '') i++
    return lines.slice(i).join('\n')
  }
  return markdown
}
