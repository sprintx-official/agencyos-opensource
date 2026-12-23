import type { TaskInfo } from '@agencyos/types'
import { KANBAN_COLUMNS } from '@/shared/lib/constants'
import { AGENCY_NAME } from '@/shared/lib/agency'
import { bugReportStyles } from './bug-report-styles'

function escape(value: string) {
  return value.replace(
    /[&<>"']/g,
    (character) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      })[character]!,
  )
}

function text(value: string | null | undefined) {
  if (!value) return ''
  const doc = new DOMParser().parseFromString(value, 'text/html')
  doc.querySelectorAll('script,style,iframe,object,embed,template').forEach((node) => node.remove())
  doc.querySelectorAll('br').forEach((node) => node.replaceWith('\n'))
  doc.querySelectorAll('p,div,li,h1,h2,h3,h4,blockquote,tr,pre').forEach((node) => {
    node.append('\n')
  })
  return (doc.body.textContent ?? '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n/g, '\n')
    .trim()
}

function evidence(value: string | null | undefined, label: string) {
  if (!value) return ''
  try {
    const url = new URL(value)
    if (!['https:', 'http:'].includes(url.protocol)) return ''
    return `<a href="${escape(url.href)}" target="_blank" rel="noopener noreferrer">${label} · View evidence ↗</a>`
  } catch {
    return ''
  }
}

const icons = [
  '<path d="m12 3 10 18H2L12 3Z"/><path d="M12 9v4m0 4h.01"/>',
  '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
  '<path d="M14.7 6.3a5 5 0 0 0-6.4 6.4L3 18a2.1 2.1 0 0 0 3 3l5.3-5.3a5 5 0 0 0 6.4-6.4l-3.2 3.2-3-3 3.2-3.2Z"/>',
]

export function createBugReportHtml(task: TaskInfo) {
  const reference = `TSK-${task.id.slice(-4).toUpperCase()}`
  const resolved = task.status === 'DONE'
  const status = resolved
    ? 'Resolved'
    : (KANBAN_COLUMNS.find((column) => column.id === task.status)?.label ?? task.status)
  const sections = [
    ['The issue', text(task.stepsToReproduce) || text(task.description)],
    ['What we found', text(task.rootCause)],
    ['How we fixed it', text(task.howItIsFixed)],
  ]
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escape(reference)} - ${escape(task.title)} - ${escape(AGENCY_NAME)}</title>
<style>${bugReportStyles}</style></head><body>
<div class="toolbar"><span>Client bug report · One A4 page</span><button id="save-pdf" type="button">Save as PDF ↗</button></div>
<p id="report-warning" role="alert" hidden></p>
<article class="page"><header><strong>${escape(AGENCY_NAME)}</strong><span>Client resolution report</span></header>
<main><div class="title-row"><h1>${escape(task.title)}</h1><span class="badge ${resolved ? 'resolved' : ''}">${resolved ? '✓ ' : ''}${escape(status)}</span></div>
<dl class="meta"><div><dt>Project</dt><dd>${escape(task.project?.name ?? 'No project')}</dd></div><div><dt>Ticket</dt><dd>${escape(reference)}</dd></div></dl>
${sections.map(([label, content], index) => `<section><span class="section-icon"><svg viewBox="0 0 24 24" aria-hidden="true">${icons[index]}</svg></span><div><h2>${label}</h2><p>${escape(content || 'Not documented yet')}</p></div></section>`).join('')}
<div class="evidence">${evidence(task.reproduceEvidenceUrl, 'Before fix')}${evidence(task.fixedEvidenceUrl, 'After fix')}</div></main>
<footer><span><strong>${escape(AGENCY_NAME)}</strong></span><span>${escape(reference)} · Resolution report</span></footer></article>
<p class="print-help">Choose “Save as PDF” in the print dialog. Use A4 paper, no margins, and turn off browser headers and footers.</p>
</body></html>`
}
