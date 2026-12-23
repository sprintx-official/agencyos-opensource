// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import type { TaskInfo } from '@agencyos/types'
import { createBugReportHtml } from './bug-report'

const task = {
  id: 'task-1234',
  type: 'BUG',
  title: 'Checkout <retry>',
  status: 'DONE',
  project: { name: 'Example & Store' },
  description: '<p>Original issue</p>',
  stepsToReproduce: '<p>Retry payment</p><ul><li>Apply discount</li><li>Retry</li></ul>',
  rootCause: '<p>Missing reference</p>',
  howItIsFixed: '<p>Preserved discount</p>',
  reproduceEvidenceUrl: 'https://video.example/before?a=1&b=2',
  fixedEvidenceUrl: 'https://video.example/after',
} as TaskInfo

function report(overrides: Partial<TaskInfo> = {}) {
  return new DOMParser().parseFromString(
    createBugReportHtml({ ...task, ...overrides }),
    'text/html',
  )
}

describe('client bug report', () => {
  it('exports real bug fields and evidence without dates or verification', () => {
    const doc = report()
    expect(doc.querySelector('h1')?.textContent).toBe('Checkout <retry>')
    expect(doc.body.textContent).toContain('Example & Store')
    expect(doc.body.textContent).toContain('TSK-1234')
    expect(doc.body.textContent).toContain('Resolved')
    expect(doc.querySelectorAll('section')).toHaveLength(3)
    expect(doc.querySelectorAll('section')[0].textContent).toContain('Apply discount')
    expect(doc.querySelectorAll('section')[1].textContent).toContain('Missing reference')
    expect(doc.querySelectorAll('section')[2].textContent).toContain('Preserved discount')
    expect(doc.querySelector('a')?.getAttribute('href')).toBe(task.reproduceEvidenceUrl)
    expect(doc.body.textContent).not.toMatch(
      /Reported|Resolved date|Verification|Bug resolution report/,
    )
  })

  it('uses readable empty states, description fallback, and actual unresolved status', () => {
    const doc = report({
      status: 'IN_PROGRESS',
      stepsToReproduce: '<p><br></p>',
      rootCause: null,
      howItIsFixed: null,
      reproduceEvidenceUrl: null,
      fixedEvidenceUrl: null,
    })
    expect(doc.body.textContent).toContain('In Progress')
    expect(doc.body.textContent).not.toContain('Resolved')
    expect(doc.body.textContent).toContain('Original issue')
    expect(doc.body.textContent?.match(/Not documented yet/g)).toHaveLength(2)
    expect(doc.querySelectorAll('a')).toHaveLength(0)
  })

  it('strips active content and rejects executable evidence links', () => {
    const doc = report({
      title: '<img src=x onerror=alert(1)>',
      rootCause: '<script>alert(1)</script><p>Cause</p><img src=x onerror=alert(1)>',
      reproduceEvidenceUrl: 'javascript:alert(1)',
      fixedEvidenceUrl: 'data:text/html,hello',
    })
    expect(doc.querySelector('h1')?.textContent).toBe('<img src=x onerror=alert(1)>')
    expect(doc.querySelector('script')).toBeNull()
    expect(doc.querySelector('[onerror]')).toBeNull()
    expect(doc.querySelectorAll('a')).toHaveLength(0)
    expect(doc.querySelectorAll('section')[1].textContent).toContain('Cause')
    expect(doc.querySelectorAll('section')[1].textContent).not.toContain('alert')
  })
})
