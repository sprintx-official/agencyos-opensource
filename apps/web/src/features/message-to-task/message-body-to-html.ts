import type { JSONContent } from '@tiptap/react'
import { deserializeContent } from '@/features/projects/components/project-chat/editor/deserialize'

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function safeHref(value: unknown): string | null {
  if (typeof value !== 'string') return null
  if (/^(https?:|mailto:|\/|#)/i.test(value)) return escapeHtml(value)
  return null
}

function renderText(node: JSONContent): string {
  let html = escapeHtml(node.text ?? '').replace(/\n/g, '<br>')

  for (const mark of node.marks ?? []) {
    if (mark.type === 'bold') html = `<strong>${html}</strong>`
    if (mark.type === 'italic') html = `<em>${html}</em>`
    if (mark.type === 'strike') html = `<s>${html}</s>`
    if (mark.type === 'code') html = `<code>${html}</code>`
    if (mark.type === 'link') {
      const href = safeHref(mark.attrs?.href)
      if (href) html = `<a href="${href}">${html}</a>`
    }
  }

  return html
}

function renderNode(node: JSONContent): string {
  if (node.type === 'text') return renderText(node)
  if (node.type === 'hardBreak') return '<br>'

  const content = (node.content ?? []).map(renderNode).join('')

  if (node.type === 'doc') return content
  if (node.type === 'paragraph') return `<p>${content}</p>`
  if (node.type === 'heading') {
    const level = Math.min(3, Math.max(1, Number(node.attrs?.level) || 1))
    return `<h${level}>${content}</h${level}>`
  }
  if (node.type === 'bulletList') return `<ul>${content}</ul>`
  if (node.type === 'orderedList') {
    const start = Number(node.attrs?.start)
    const attribute = Number.isFinite(start) && start !== 1 ? ` start="${start}"` : ''
    return `<ol${attribute}>${content}</ol>`
  }
  if (node.type === 'listItem') return `<li>${content}</li>`
  if (node.type === 'blockquote') return `<blockquote>${content}</blockquote>`
  if (node.type === 'codeBlock') return `<pre><code>${content}</code></pre>`
  if (node.type === 'horizontalRule') return '<hr>'
  if (node.type === 'referenceMention') {
    const type = escapeHtml(String(node.attrs?.refType ?? ''))
    const label = escapeHtml(String(node.attrs?.label ?? ''))
    return `[${type}: ${label}]`
  }

  return content
}

export function messageBodyToHtml(content: string): string {
  return renderNode(deserializeContent(content.replace(/\r\n?/g, '\n')))
}
