import type { JSONContent } from '@tiptap/react'
import { referencePlaceholder, type RefType } from './reference-mention-extension'

export interface MentionPayload {
  userIds: string[]
  everyone: boolean
  here: boolean
}

type RefPayload = { type: 'file' | 'doc' | 'blocker' | 'task'; id: string }

export interface SerializedComposer {
  content: string
  mentions: MentionPayload
  references: RefPayload[]
}

interface Mentions {
  userIds: Set<string>
  everyone: boolean
  here: boolean
  references: RefPayload[]
  refSeen: Set<string>
}

interface Mark {
  type: string
  attrs?: Record<string, unknown>
}

// `_` is deliberately not escaped: GFM keeps intraword underscores (snake_case) literal.
function escapeText(text: string): string {
  return text.replace(/([\\`*~[\]])/g, '\\$1')
}

function escapeLeadingBlockMarker(text: string): string {
  return text.replace(/^(\s*)(- |\d+\. |> |>$|```)/, '$1\\$2')
}

// `code` is terminal: markdown is literal inside a code span, so other marks don't nest.
function applyMarks(text: string, marks: Mark[] | undefined, isAtStartOfLine = false): string {
  const types = new Set((marks ?? []).map((m) => m.type))

  if (types.has('code')) {
    const longestRun = Math.max(0, ...Array.from(text.matchAll(/`+/g), (match) => match[0].length))
    const delimiter = '`'.repeat(longestRun + 1)
    const padding = text.startsWith('`') || text.endsWith('`') ? ' ' : ''
    return `${delimiter}${padding}${text}${padding}${delimiter}`
  }

  let out = escapeText(text)
  if (isAtStartOfLine) out = escapeLeadingBlockMarker(out)
  if (types.has('bold')) out = `**${out}**`
  if (types.has('italic')) out = `*${out}*`
  if (types.has('strike')) out = `~~${out}~~`
  const link = marks?.find((mark) => mark.type === 'link')
  const href = typeof link?.attrs?.href === 'string' ? link.attrs.href : null
  if (href) out = `[${out}](${href.replace(/\)/g, '\\)')})`
  return out
}

function visitInline(node: JSONContent, parts: string[], m: Mentions): void {
  if (!node) return

  if (node.type === 'text' && typeof node.text === 'string') {
    const isAtStartOfLine = parts.length === 0 || parts[parts.length - 1].endsWith('\n')
    parts.push(applyMarks(node.text, node.marks as Mark[] | undefined, isAtStartOfLine))
    return
  }

  if (node.type === 'hardBreak') {
    parts.push('  \n')
    return
  }

  if (node.type === 'referenceMention') {
    const refType = (node.attrs?.refType as RefType) ?? 'people'
    const id = (node.attrs?.id as string) ?? ''
    const label = (node.attrs?.label as string) ?? ''
    const kind = (node.attrs?.kind as string) ?? 'user'
    parts.push(referencePlaceholder(refType, label))

    if (refType === 'people') {
      if (kind === 'everyone') {
        m.everyone = true
      } else if (kind === 'here') {
        m.here = true
      } else if (id) {
        m.userIds.add(id)
      }
    } else if (
      (refType === 'file' || refType === 'doc' || refType === 'blocker' || refType === 'task') &&
      id
    ) {
      const key = `${refType}:${id}`
      if (!m.refSeen.has(key)) {
        m.refSeen.add(key)
        m.references.push({ type: refType, id })
      }
    }
    return
  }

  if (Array.isArray(node.content)) {
    for (const child of node.content) visitInline(child, parts, m)
  }
}

function inlineText(node: JSONContent, m: Mentions): string {
  const parts: string[] = []
  if (Array.isArray(node.content)) {
    for (const child of node.content) visitInline(child, parts, m)
  }
  return parts.join('')
}

function rawText(node: JSONContent): string {
  if (node.type === 'text') return node.text ?? ''
  if (node.type === 'hardBreak') return '\n'
  return (node.content ?? []).map(rawText).join('')
}

function prefixLines(text: string, prefix: string): string {
  return text
    .split('\n')
    .map((line) => `${prefix}${line}`)
    .join('\n')
}

function renderList(node: JSONContent, m: Mentions): string {
  const ordered = node.type === 'orderedList'
  const start = typeof node.attrs?.start === 'number' ? node.attrs.start : 1

  return (node.content ?? [])
    .map((item, index) => {
      const marker = ordered ? `${start + index}. ` : '- '
      const children = item.content ?? []
      const first = children[0]
      const firstText = first
        ? renderBlock(first, m)
            .split('\n')
            .map((line, lineIndex) => (lineIndex === 0 ? line : `    ${line}`))
            .join('\n')
        : ''
      const rest = children.slice(1).map((child) => {
        const rendered = renderBlock(child, m)
        const separator = child.type === 'paragraph' ? '\n\n' : '\n'
        return `${separator}${prefixLines(rendered, '    ')}`
      })
      return `${marker}${firstText}${rest.join('')}`
    })
    .join('\n')
}

function renderBlock(node: JSONContent, m: Mentions): string {
  switch (node.type) {
    case 'paragraph':
      return inlineText(node, m)
    case 'heading': {
      const level = node.attrs?.level === 3 ? 3 : 2
      return `${'#'.repeat(level)} ${inlineText(node, m)}`
    }
    case 'codeBlock': {
      const value = rawText(node)
      const longestRun = Math.max(
        0,
        ...Array.from(value.matchAll(/`+/g), (match) => match[0].length),
      )
      const fence = '`'.repeat(Math.max(3, longestRun + 1))
      return `${fence}\n${value}\n${fence}`
    }
    case 'blockquote':
      return prefixLines(renderChildren(node, m), '> ')
    case 'bulletList':
    case 'orderedList':
      return renderList(node, m)
    default:
      return renderChildren(node, m) || inlineText(node, m)
  }
}

function renderChildren(node: JSONContent, m: Mentions): string {
  return (node.content ?? []).map((child) => renderBlock(child, m)).join('\n\n')
}

export function serializeEditor(json: JSONContent): SerializedComposer {
  const m: Mentions = {
    userIds: new Set(),
    everyone: false,
    here: false,
    references: [],
    refSeen: new Set(),
  }

  const content = (json.content ?? [])
    .map((child) => renderBlock(child, m))
    .join('\n\n')
    .replace(/\n+$/g, '')
    .trim()

  return {
    content,
    mentions: { userIds: Array.from(m.userIds), everyone: m.everyone, here: m.here },
    references: m.references,
  }
}
