import { marked, Renderer } from 'marked'
import sanitizeHtml from 'sanitize-html'

export interface MarkdownOptions {
  urlMap?: Record<string, string>
  attachmentMap?: Record<string, string>
}

const SANITIZE_CONFIG: sanitizeHtml.IOptions = {
  allowedTags: [
    'h1',
    'h2',
    'h3',
    'p',
    'strong',
    'em',
    's',
    'code',
    'pre',
    'ul',
    'ol',
    'li',
    'blockquote',
    'hr',
    'br',
    'a',
    'mark',
    'img',
    'table',
    'thead',
    'tbody',
    'tr',
    'th',
    'td',
  ],
  allowedAttributes: {
    a: ['href', 'title'],
    img: ['src', 'alt', 'title', 'data-attachment-id', 'data-width'],
    code: ['class'],
    pre: ['class'],
    ul: ['data-type'],
    li: ['data-type', 'data-checked'],
  },
  allowedSchemes: ['http', 'https', 'mailto'],
  allowedSchemesAppliedToAttributes: ['href', 'src'],
  disallowedTagsMode: 'discard',
}

function safeDecodeURIComponent(value: string): string {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

function htmlAttrEscape(value: string): string {
  return value.replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

export function markdownToTiptapHtml(markdown: string, options: MarkdownOptions = {}): string {
  const renderer = new Renderer()

  renderer.heading = function (token) {
    const level = Math.min(token.depth, 3)
    const text = this.parser.parseInline(token.tokens)
    return `<h${level}>${text}</h${level}>\n`
  }

  renderer.del = function (token) {
    const text = this.parser.parseInline(token.tokens)
    return `<s>${text}</s>`
  }

  renderer.image = ({ href, title, text }) => {
    const alt = htmlAttrEscape(text || '')
    const titleAttribute = title ? ` title="${htmlAttrEscape(title)}"` : ''
    const decodedHref = safeDecodeURIComponent(href)
    const attachmentId = options.attachmentMap?.[decodedHref]
    if (attachmentId) {
      return `<img data-attachment-id="${htmlAttrEscape(attachmentId)}" alt="${alt}"${titleAttribute} />`
    }
    const mapped = options.urlMap?.[decodedHref] ?? href
    return `<img src="${htmlAttrEscape(mapped)}" alt="${alt}"${titleAttribute} />`
  }

  renderer.list = function (token) {
    const tag = token.ordered ? 'ol' : 'ul'
    const isTaskList = !token.ordered && token.items.every((item) => item.task)
    const attribute = isTaskList ? ' data-type="taskList"' : ''
    const body = token.items.map((item) => this.listitem(item)).join('')
    return `<${tag}${attribute}>${body}</${tag}>\n`
  }

  renderer.listitem = function (item) {
    const content = this.parser.parse(item.tokens)
    if (item.task) {
      const checked = item.checked ? 'true' : 'false'
      return `<li data-type="taskItem" data-checked="${checked}">${content}</li>`
    }
    return `<li>${content}</li>`
  }

  renderer.checkbox = () => ''

  const rawHtml = marked.parse(markdown, {
    gfm: true,
    breaks: false,
    renderer,
    async: false,
  }) as string

  return sanitizeHtml(rawHtml, SANITIZE_CONFIG)
}
