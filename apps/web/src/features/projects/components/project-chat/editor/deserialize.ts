import type { JSONContent } from '@tiptap/react'
import { tokenizeInline, type DeserializeContext, type InlineNode } from './deserialize-inline'

export type { DeserializeContext } from './deserialize-inline'

function paragraph(lines: string | string[], ctx: DeserializeContext): JSONContent {
  const values = Array.isArray(lines) ? lines : [lines]
  const content: InlineNode[] = []
  values.forEach((value, index) => {
    const hardBreak = index > 0 && values[index - 1].endsWith('  ')
    if (index > 0) {
      content.push(hardBreak ? { type: 'hardBreak' } : { type: 'text', text: '\n' })
    }
    content.push(...tokenizeInline(value.replace(/ {2}$/, ''), ctx))
  })
  return { type: 'paragraph', content: content.length ? content : undefined }
}

interface ListMatch {
  indent: number
  ordered: boolean
  start: number
  text: string
}

function matchList(line: string): ListMatch | null {
  const match = /^(\s*)([-+*]|(\d+)\.)\s+(.*)$/.exec(line)
  if (!match) return null
  return {
    indent: match[1].length,
    ordered: Boolean(match[3]),
    start: match[3] ? Number(match[3]) : 1,
    text: match[4],
  }
}

function parseList(
  lines: string[],
  startIndex: number,
  indent: number,
  ordered: boolean,
  ctx: DeserializeContext,
): { node: JSONContent; next: number } {
  const items: JSONContent[] = []
  let index = startIndex
  let listStart = 1

  while (index < lines.length) {
    const match = matchList(lines[index])
    if (!match || match.indent !== indent || match.ordered !== ordered) break
    if (items.length === 0) listStart = match.start

    const firstParagraph = [match.text]
    index += 1
    while (
      index < lines.length &&
      lines[index].trim() !== '' &&
      lines[index].search(/\S/) >= indent + 4 &&
      !matchList(lines[index])
    ) {
      firstParagraph.push(lines[index].slice(indent + 4))
      index += 1
    }
    const children: JSONContent[] = [paragraph(firstParagraph, ctx)]

    while (index < lines.length) {
      if (lines[index].trim() === '') {
        let next = index
        while (next < lines.length && lines[next].trim() === '') next += 1
        const nextList = next < lines.length ? matchList(lines[next]) : null
        if (nextList?.indent === indent && nextList.ordered === ordered) {
          index = next
          break
        }
        if (next < lines.length && lines[next].search(/\S/) >= indent + 4) {
          index = next
          const continuation: string[] = []
          while (
            index < lines.length &&
            lines[index].trim() !== '' &&
            lines[index].search(/\S/) >= indent + 4 &&
            !matchList(lines[index])
          ) {
            continuation.push(lines[index].slice(indent + 4))
            index += 1
          }
          children.push(paragraph(continuation, ctx))
          continue
        }
        break
      }

      const nested = matchList(lines[index])
      if (nested && nested.indent > indent) {
        const parsed = parseList(lines, index, nested.indent, nested.ordered, ctx)
        children.push(parsed.node)
        index = parsed.next
        continue
      }
      break
    }

    items.push({ type: 'listItem', content: children })
  }

  return {
    node: {
      type: ordered ? 'orderedList' : 'bulletList',
      attrs: ordered ? { start: listStart } : undefined,
      content: items,
    },
    next: index,
  }
}

function startsBlock(line: string): boolean {
  return (
    /^#{2,3}\s+/.test(line) ||
    /^`{3,}/.test(line) ||
    line.startsWith('> ') ||
    line === '>' ||
    matchList(line)?.indent === 0
  )
}

function parseBlocks(lines: string[], ctx: DeserializeContext): JSONContent[] {
  const blocks: JSONContent[] = []
  let i = 0

  while (i < lines.length) {
    const line = lines[i]

    if (line.trim() === '') {
      i += 1
      continue
    }

    const heading = /^(#{2,3})\s+(.*)$/.exec(line)
    if (heading) {
      blocks.push({
        type: 'heading',
        attrs: { level: heading[1].length },
        content: tokenizeInline(heading[2], ctx),
      })
      i += 1
      continue
    }

    const codeFence = /^(`{3,})(.*)$/.exec(line)
    if (codeFence) {
      const code: string[] = []
      const fence = codeFence[1]
      i += 1
      while (i < lines.length && lines[i] !== fence) {
        code.push(lines[i])
        i += 1
      }
      if (i < lines.length) i += 1
      blocks.push({
        type: 'codeBlock',
        content: code.length ? [{ type: 'text', text: code.join('\n') }] : undefined,
      })
      continue
    }

    if (line.startsWith('> ') || line === '>') {
      const quoted: string[] = []
      while (i < lines.length && (lines[i].startsWith('> ') || lines[i] === '>')) {
        quoted.push(lines[i].replace(/^> ?/, ''))
        i += 1
      }
      blocks.push({
        type: 'blockquote',
        content: parseBlocks(quoted, ctx),
      })
      continue
    }

    const list = matchList(line)
    if (list?.indent === 0) {
      const parsed = parseList(lines, i, 0, list.ordered, ctx)
      blocks.push(parsed.node)
      i = parsed.next
      continue
    }

    const paragraphLines = [line]
    i += 1
    while (i < lines.length && lines[i].trim() !== '' && !startsBlock(lines[i])) {
      paragraphLines.push(lines[i])
      i += 1
    }
    blocks.push(paragraph(paragraphLines, ctx))
  }

  return blocks
}

export function deserializeContent(content: string, ctx: DeserializeContext = {}): JSONContent {
  const blocks = parseBlocks(content.split('\n'), ctx)

  return { type: 'doc', content: blocks.length ? blocks : [{ type: 'paragraph' }] }
}
