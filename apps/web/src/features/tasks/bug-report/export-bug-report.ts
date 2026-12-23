import type { TaskInfo } from '@agencyos/types'
import { toast } from 'sonner'
import { createBugReportHtml } from './bug-report'

export function fitBugReport(doc: Document) {
  const main = doc.querySelector('main')!
  const footer = doc.querySelector('footer')!
  for (let font = 12; font >= 10; font -= 0.5) {
    doc.documentElement.style.setProperty('--report-font', `${font}px`)
    doc.documentElement.style.setProperty('--section-padding', `${font === 12 ? 23 : 16}px`)
    if (main.getBoundingClientRect().bottom + 24 <= footer.getBoundingClientRect().top) return true
  }
  return false
}

export function exportBugReport(task: TaskInfo) {
  if (task.type !== 'BUG') return
  const preview = window.open('', '_blank')
  if (!preview) {
    toast.error('Allow pop-ups to export the bug report, then try again.')
    return
  }
  preview.opener = null
  preview.document.open()
  preview.document.write(createBugReportHtml(task))
  preview.document.close()
  const save = preview.document.querySelector<HTMLButtonElement>('#save-pdf')!
  const warning = preview.document.querySelector<HTMLParagraphElement>('#report-warning')!
  const print = () => {
    if (preview.closed) return
    if (!fitBugReport(preview.document)) {
      warning.hidden = false
      warning.textContent =
        'This report is too long for one readable page. Shorten the issue, root cause, or fix details in the ticket, then export again.'
      save.disabled = true
      return
    }
    preview.focus()
    preview.print()
  }
  save.addEventListener('click', print)
  preview.requestAnimationFrame(() => preview.requestAnimationFrame(print))
}
