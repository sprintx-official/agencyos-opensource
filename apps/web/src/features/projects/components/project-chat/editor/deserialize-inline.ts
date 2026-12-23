import type { RefType, MentionKind } from './reference-mention-extension'

export interface DeserializeContext {
  members?: Array<{ user: { id: string; firstName: string | null; lastName: string | null } }>
  references?: Array<{ type: string; id: string; title?: string; fileName?: string }>
  mentions?: { userIds: string[]; everyone: boolean; here: boolean }
}

type TextMark = { type: string; attrs?: Record<string, unknown> }
type TextNode = { type: 'text'; text: string; marks?: TextMark[] }
type RefNode = {
  type: 'referenceMention'
  attrs: { refType: RefType; id: string; label: string; kind?: MentionKind }
}
export type InlineNode = TextNode | RefNode | { type: 'hardBreak' }

function text(value: string, markTypes: Array<string | TextMark>): TextNode {
  const node: TextNode = { type: 'text', text: value }
  if (markTypes.length) {
    node.marks = markTypes.map((mark) => (typeof mark === 'string' ? { type: mark } : mark))
  }
  return node
}

function unescape(value: string): string {
  return value.replace(/^(\s*)\\(- |\d+\. |> |>$|```)/, '$1$2').replace(/\\([\\`*~[\]])/g, '$1')
}

function findUnescaped(value: string, target: string, start: number): number {
  for (let index = start; index < value.length; index += 1) {
    if (value[index] === '\\') {
      index += 1
      continue
    }
    if (value[index] === target) return index
  }
  return -1
}

function matchMarkdownLink(rest: string): { label: string; href: string; length: number } | null {
  if (rest[0] !== '[') return null
  const labelEnd = findUnescaped(rest, ']', 1)
  if (labelEnd < 0 || rest[labelEnd + 1] !== '(') return null
  const hrefEnd = findUnescaped(rest, ')', labelEnd + 2)
  if (hrefEnd < 0) return null
  return {
    label: rest.slice(1, labelEnd),
    href: rest.slice(labelEnd + 2, hrefEnd).replace(/\\\)/g, ')'),
    length: hrefEnd + 1,
  }
}

export function tokenizeInline(input: string, ctx: DeserializeContext): InlineNode[] {
  const out: InlineNode[] = []
  let buf = ''
  let i = 0

  const flush = (marks: string[]) => {
    if (buf) {
      out.push(text(unescape(buf), marks))
      buf = ''
    }
  }

  while (i < input.length) {
    const rest = input.slice(i)

    if (input[i] === '\\' && i + 1 < input.length) {
      buf += input[i] + input[i + 1]
      i += 2
      continue
    }

    const ref = matchReference(rest, ctx)
    if (ref) {
      flush([])
      out.push(ref.node)
      i += ref.length
      continue
    }

    const link = matchMarkdownLink(rest)
    if (link) {
      flush([])
      const linkMark: TextMark = { type: 'link', attrs: { href: link.href } }
      out.push(
        ...tokenizeInline(link.label, ctx).map((node) =>
          node.type === 'text' ? text(node.text, [...(node.marks ?? []), linkMark]) : node,
        ),
      )
      i += link.length
      continue
    }

    const code = /^(`+)([\s\S]*?)\1/.exec(rest)
    if (code) {
      flush([])
      const padded = code[2]
      const value =
        padded.startsWith(' ') && padded.endsWith(' ') && padded.trim()
          ? padded.slice(1, -1)
          : padded
      out.push(text(value, ['code']))
      i += code[0].length
      continue
    }

    const boldItalic = /^\*\*\*([^\n]+?)\*\*\*/.exec(rest)
    if (boldItalic) {
      flush([])
      out.push(
        ...wrapMark(boldItalic[1], 'italic', ctx).map((node) =>
          node.type === 'text' ? text(node.text, [...(node.marks ?? []), 'bold']) : node,
        ),
      )
      i += boldItalic[0].length
      continue
    }

    const bold = /^\*\*([^\n]+?)\*\*/.exec(rest)
    if (bold) {
      flush([])
      out.push(...wrapMark(bold[1], 'bold', ctx))
      i += bold[0].length
      continue
    }

    const strike = /^~~([^\n]+?)~~/.exec(rest)
    if (strike) {
      flush([])
      out.push(...wrapMark(strike[1], 'strike', ctx))
      i += strike[0].length
      continue
    }

    const italic = /^\*([^\n*]+?)\*/.exec(rest)
    if (italic) {
      flush([])
      out.push(...wrapMark(italic[1], 'italic', ctx))
      i += italic[0].length
      continue
    }

    buf += input[i]
    i += 1
  }

  flush([])
  return out
}

function wrapMark(inner: string, mark: string, ctx: DeserializeContext): InlineNode[] {
  return tokenizeInline(inner, ctx).map((node) =>
    node.type === 'text' ? text(node.text, [...(node.marks ?? []), mark]) : node,
  )
}

function findRef(refType: RefType, label: string, ctx: DeserializeContext): string | null {
  const match = ctx.references?.find(
    (reference) =>
      reference.type === refType && (reference.title === label || reference.fileName === label),
  )
  return match?.id ?? null
}

function matchReference(
  rest: string,
  ctx: DeserializeContext,
): { node: RefNode; length: number } | null {
  const bracket = /^\[(file|doc|blocker|task): ([^\]\n]+)\] ?/.exec(rest)
  if (bracket) {
    const refType = bracket[1] as RefType
    const label = bracket[2]
    const id = findRef(refType, label, ctx) ?? ''
    return {
      node: { type: 'referenceMention', attrs: { refType, id, label } },
      length: bracket[0].length,
    }
  }

  const everyone = /^@everyone\b ?/.exec(rest)
  if (everyone && ctx.mentions?.everyone) {
    return {
      node: {
        type: 'referenceMention',
        attrs: { refType: 'people', id: '__everyone__', label: 'everyone', kind: 'everyone' },
      },
      length: everyone[0].length,
    }
  }

  const here = /^@here\b ?/.exec(rest)
  if (here && ctx.mentions?.here) {
    return {
      node: {
        type: 'referenceMention',
        attrs: { refType: 'people', id: '__here__', label: 'here', kind: 'here' },
      },
      length: here[0].length,
    }
  }

  return matchUserMention(rest, ctx)
}

function matchUserMention(
  rest: string,
  ctx: DeserializeContext,
): { node: RefNode; length: number } | null {
  if (rest[0] !== '@' || !ctx.members?.length) return null
  const afterAt = rest.slice(1)
  const candidates = ctx.members
    .map((member) => ({
      id: member.user.id,
      name: `${member.user.firstName ?? ''} ${member.user.lastName ?? ''}`.trim(),
    }))
    .filter((candidate) => candidate.name && afterAt.startsWith(candidate.name))
    .sort((a, b) => b.name.length - a.name.length)
  const best = candidates[0]
  if (!best) return null
  const consumed = 1 + best.name.length
  const trailing = rest[consumed] === ' ' ? 1 : 0
  return {
    node: {
      type: 'referenceMention',
      attrs: { refType: 'people', id: best.id, label: best.name, kind: 'user' },
    },
    length: consumed + trailing,
  }
}
