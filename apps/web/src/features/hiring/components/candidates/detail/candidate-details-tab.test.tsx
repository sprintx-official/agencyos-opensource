// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { CandidateDTO } from '../../../types'

vi.mock('../../../api', () => ({
  useUpdateCandidate: () => ({ mutateAsync: vi.fn() }),
}))

import { CandidateDetailsTab } from './candidate-details-tab'

globalThis.IS_REACT_ACT_ENVIRONMENT = true
const roots: Root[] = []

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
})

describe('CandidateDetailsTab application email', () => {
  it('shows the stored subject, received time, and message', () => {
    const container = renderDetails({
      ...candidate,
      applicationEmailSubject: 'Application for Designer',
      applicationEmailReceivedAt: '2026-08-20T10:00:00.000Z',
      applicationMessage: 'Hello HR,\nPlease find my CV attached.',
    })

    expect(container.textContent).toContain('Application email')
    expect(container.textContent).toContain('Application for Designer')
    expect(container.textContent).toContain('Hello HR,')
    expect(container.textContent).toContain('Please find my CV attached.')
    expect(container.querySelector('time')?.getAttribute('dateTime')).toBe(
      '2026-08-20T10:00:00.000Z',
    )
  })

  it('omits the section for candidates not imported from email', () => {
    const container = renderDetails(candidate)
    expect(container.textContent).not.toContain('Application email')
  })
})

const candidate = {
  id: 'candidate-1',
  name: 'Ada Applicant',
  email: 'ada@example.com',
  applicationEmailSubject: null,
  applicationEmailReceivedAt: null,
  applicationMessage: null,
} as CandidateDTO

function renderDetails(value: CandidateDTO) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)
  act(() => root.render(<CandidateDetailsTab candidate={value} isManager />))
  return container
}
