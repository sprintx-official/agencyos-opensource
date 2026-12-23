// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { TaskInfo } from '@agencyos/types'
import { toast } from 'sonner'
import { createBugReportHtml } from './bug-report'
import { exportBugReport, fitBugReport } from './export-bug-report'

vi.mock('sonner', () => ({ toast: { error: vi.fn() } }))
afterEach(() => vi.restoreAllMocks())
const task = { id: 'task-1234', type: 'BUG', title: 'Retry', status: 'DONE' } as TaskInfo

function previewDocument(contentBottom: number) {
  const doc = new DOMParser().parseFromString(createBugReportHtml(task), 'text/html')
  vi.spyOn(doc.querySelector('main')!, 'getBoundingClientRect').mockReturnValue({
    bottom: contentBottom,
  } as DOMRect)
  vi.spyOn(doc.querySelector('footer')!, 'getBoundingClientRect').mockReturnValue({
    top: 1060,
  } as DOMRect)
  return doc
}

describe('bug report export', () => {
  it('keeps normal reports at their readable original size', () => {
    const doc = previewDocument(800)
    expect(fitBugReport(doc)).toBe(true)
    expect(doc.documentElement.style.getPropertyValue('--report-font')).toBe('12px')
  })

  it('refuses reports that cannot fit at the minimum font size', () => {
    const doc = previewDocument(1400)
    expect(fitBugReport(doc)).toBe(false)
    expect(doc.documentElement.style.getPropertyValue('--report-font')).toBe('10px')
  })

  it('reports blocked popups and never exports non-bug tasks', () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null)
    exportBugReport({ ...task, type: 'TASK' })
    expect(open).not.toHaveBeenCalled()
    exportBugReport(task)
    expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('Allow pop-ups'))
  })

  it('opens the current task report and wires a reusable print action', () => {
    const doc = previewDocument(800)
    const write = vi.spyOn(doc, 'write').mockImplementation(() => {})
    vi.spyOn(doc, 'open').mockImplementation(() => doc)
    vi.spyOn(doc, 'close').mockImplementation(() => {})
    const print = vi.fn()
    const preview = {
      document: doc,
      closed: false,
      opener: window,
      focus: vi.fn(),
      print,
      requestAnimationFrame: vi.fn(),
    }
    vi.spyOn(window, 'open').mockReturnValue(preview as unknown as Window)
    exportBugReport(task)
    expect(write).toHaveBeenCalledWith(expect.stringContaining('<h1>Retry</h1>'))
    expect(preview.opener).toBeNull()
    doc.querySelector<HTMLButtonElement>('#save-pdf')!.click()
    expect(print).toHaveBeenCalledOnce()
  })

  it('blocks printing with an actionable message instead of clipping a long report', () => {
    const doc = previewDocument(1400)
    vi.spyOn(doc, 'write').mockImplementation(() => {})
    vi.spyOn(doc, 'open').mockImplementation(() => doc)
    vi.spyOn(doc, 'close').mockImplementation(() => {})
    const print = vi.fn()
    vi.spyOn(window, 'open').mockReturnValue({
      document: doc,
      closed: false,
      print,
      requestAnimationFrame: vi.fn(),
    } as unknown as Window)
    exportBugReport(task)
    doc.querySelector<HTMLButtonElement>('#save-pdf')!.click()
    expect(print).not.toHaveBeenCalled()
    expect(doc.querySelector<HTMLButtonElement>('#save-pdf')!.disabled).toBe(true)
    expect(doc.querySelector<HTMLElement>('#report-warning')!.hidden).toBe(false)
  })
})
