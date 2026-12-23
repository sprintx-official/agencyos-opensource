// Extract plain text from a doc body. Tiptap stores its content as either
// JSON ({type:'doc',content:[...]}) or HTML ('<p>...</p>'); both are in use
// here (the import path writes HTML, the editor writes JSON). FTS over the
// raw form would index structural keys / tag names — strip them.

interface TiptapNode {
  type?: string
  text?: string
  content?: TiptapNode[]
}

export function tiptapToText(content: string | null | undefined): string {
  if (!content) return ''
  const trimmed = content.trimStart()
  // JSON path: Tiptap doc objects always start with '{'.
  if (trimmed.startsWith('{')) {
    try {
      const parts: string[] = []
      walk(JSON.parse(content) as TiptapNode, parts)
      return clean(parts.join(' '))
    } catch {
      // Malformed JSON — fall through to the HTML/text path.
    }
  }
  // HTML / plain text path: strip tags + decode common entities.
  const stripped = content
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
  return clean(stripped)
}

function walk(node: TiptapNode | null | undefined, out: string[]): void {
  if (!node) return
  if (typeof node.text === 'string') out.push(node.text)
  if (Array.isArray(node.content)) {
    for (const child of node.content) walk(child, out)
  }
}

function clean(s: string): string {
  // Postgres text columns reject NUL bytes. Collapse whitespace too.
  return s.replaceAll('\u0000', '').replace(/\s+/g, ' ').trim()
}
