const ALLOWED_TAGS = new Set([
  'a',
  'audio',
  'b',
  'blockquote',
  'br',
  'code',
  'del',
  'div',
  'em',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'hr',
  'i',
  'iframe',
  'img',
  'li',
  'ol',
  'p',
  'pre',
  's',
  'source',
  'span',
  'strike',
  'strong',
  'table',
  'tbody',
  'td',
  'tfoot',
  'th',
  'thead',
  'tr',
  'u',
  'ul',
  'video',
])

const REMOVED_WITH_CONTENT = new Set(['script', 'style', 'template', 'object', 'svg', 'math'])
const GLOBAL_ATTRIBUTES = new Set([
  'data-attachment-id',
  'data-banner',
  'data-checked',
  'data-color',
  'data-type',
  'data-width',
])
const TAG_ATTRIBUTES: Record<string, Set<string>> = {
  a: new Set(['href', 'target', 'title']),
  audio: new Set(['controls', 'src']),
  iframe: new Set(['height', 'src', 'title', 'width']),
  img: new Set(['alt', 'height', 'src', 'title', 'width']),
  ol: new Set(['start']),
  source: new Set(['src', 'type']),
  td: new Set(['colspan', 'rowspan']),
  th: new Set(['colspan', 'rowspan', 'scope']),
  video: new Set(['controls', 'height', 'poster', 'src', 'width']),
}

export function sanitizeVersionHistoryHtml(html: string): string {
  const parsed = new DOMParser().parseFromString(html, 'text/html')
  const output = document.implementation.createHTMLDocument('')
  const fragment = output.createDocumentFragment()

  for (const child of Array.from(parsed.body.childNodes)) {
    const sanitized = sanitizeNode(child, output)
    if (sanitized) fragment.append(sanitized)
  }
  output.body.append(fragment)
  return output.body.innerHTML
}

function sanitizeNode(node: Node, output: Document): Node | null {
  if (node.nodeType === Node.TEXT_NODE) return output.createTextNode(node.textContent ?? '')
  if (node.nodeType !== Node.ELEMENT_NODE) return null

  const source = node as Element
  const tag = source.tagName.toLowerCase()
  if (REMOVED_WITH_CONTENT.has(tag)) return null
  if (!ALLOWED_TAGS.has(tag)) {
    const fragment = output.createDocumentFragment()
    for (const child of Array.from(source.childNodes)) {
      const sanitized = sanitizeNode(child, output)
      if (sanitized) fragment.append(sanitized)
    }
    return fragment
  }

  const element = output.createElement(tag)
  const allowedAttributes = TAG_ATTRIBUTES[tag] ?? new Set<string>()
  for (const attribute of Array.from(source.attributes)) {
    const name = attribute.name.toLowerCase()
    if (!GLOBAL_ATTRIBUTES.has(name) && !allowedAttributes.has(name)) continue
    if (['href', 'poster', 'src'].includes(name) && !safeUrl(attribute.value, name === 'href')) {
      continue
    }
    if (name === 'target' && attribute.value !== '_blank' && attribute.value !== '_self') continue
    element.setAttribute(name, attribute.value)
  }

  if (tag === 'a' && element.getAttribute('target') === '_blank') {
    element.setAttribute('rel', 'noopener noreferrer')
  }
  if (tag === 'iframe') {
    element.setAttribute('sandbox', '')
    element.setAttribute('referrerpolicy', 'no-referrer')
  }
  for (const child of Array.from(source.childNodes)) {
    const sanitized = sanitizeNode(child, output)
    if (sanitized) element.append(sanitized)
  }
  return element
}

function safeUrl(value: string, link: boolean): boolean {
  const normalized = Array.from(value)
    .filter((character) => character.charCodeAt(0) > 32)
    .join('')
    .toLowerCase()
  if (normalized.startsWith('/') || normalized.startsWith('#')) return true
  if (/^https?:\/\//.test(normalized)) return true
  return link && /^(mailto:|tel:)/.test(normalized)
}
