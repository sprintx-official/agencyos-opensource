// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CareersEmailAttachmentDTO, CareersEmailCandidateDTO } from '../../types'

const fetchBlob = vi.hoisted(() => vi.fn())
const importCandidate = vi.hoisted(() => vi.fn())

vi.mock('../../api', () => ({
  fetchCareersEmailAttachmentBlob: fetchBlob,
  useImportCareersEmailCandidate: () => ({ mutateAsync: importCandidate, isPending: false }),
}))
vi.mock('@/shared/components/modal', () => ({
  Modal: ({ children }: { children: React.ReactNode }) => <div data-modal>{children}</div>,
}))
vi.mock('@/shared/components/file-preview/file-preview-content', () => ({
  FilePreviewContent: ({
    file,
    onReady,
    onError,
  }: {
    file: { fileName: string; url: string }
    onReady?: () => void
    onError?: () => void
  }) => (
    <div data-preview data-url={file.url}>
      {file.fileName}
      <button type="button" onClick={onReady}>
        Finish preview
      </button>
      <button type="button" onClick={onError}>
        Fail preview
      </button>
    </div>
  ),
}))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

import { CareersEmailReviewModal } from './careers-email-review-modal'

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const roots: Root[] = []
const createObjectURL = vi.fn(() => 'blob:resume-preview')
const revokeObjectURL = vi.fn()

const attachment: CareersEmailAttachmentDTO = {
  id: 'attachment-1',
  fileName: 'Ada CV.pdf',
  mimeType: 'application/pdf',
  size: 1024,
}
const message: CareersEmailCandidateDTO = {
  messageId: 'message-1',
  proposedName: 'Ada Applicant',
  senderEmail: 'ada@example.com',
  subject: 'Application for Acme',
  receivedAt: '2026-08-20T10:00:00.000Z',
  attachments: [attachment],
  defaultAttachmentId: attachment.id,
}

beforeEach(() => {
  vi.stubGlobal('URL', { ...URL, createObjectURL, revokeObjectURL })
  fetchBlob.mockResolvedValue(new Blob(['resume'], { type: 'application/pdf' }))
  importCandidate.mockResolvedValue({ id: 'candidate-1' })
})

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
  vi.clearAllMocks()
  vi.unstubAllGlobals()
})

describe('CareersEmailReviewModal', () => {
  it('loads a secure blob preview and enables confirmation only after review', async () => {
    const onCreated = vi.fn()
    const container = renderModal({ onCreated })

    expect(button(container, 'Confirm & Create Candidate').disabled).toBe(true)
    await vi.waitFor(() => expect(container.querySelector('[data-preview]')).not.toBeNull())
    expect(fetchBlob).toHaveBeenCalledWith({
      messageId: 'message-1',
      attachmentId: 'attachment-1',
    })
    expect(container.querySelector('[data-preview]')?.getAttribute('data-url')).toBe(
      'blob:resume-preview',
    )
    expect(button(container, 'Confirm & Create Candidate').disabled).toBe(true)

    act(() => button(container, 'Finish preview').click())
    expect(button(container, 'Confirm & Create Candidate').disabled).toBe(false)
    await act(async () => button(container, 'Confirm & Create Candidate').click())

    expect(importCandidate).toHaveBeenCalledWith({
      messageId: 'message-1',
      attachmentId: 'attachment-1',
      name: 'Ada Applicant',
    })
    expect(onCreated).toHaveBeenCalledWith('candidate-1')
  })

  it('requires explicit confirmation after using the failed-preview download fallback', async () => {
    const anchorClick = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined)
    const container = renderModal()
    await vi.waitFor(() => expect(container.querySelector('[data-preview]')).not.toBeNull())

    act(() => button(container, 'Fail preview').click())
    expect(button(container, 'Confirm & Create Candidate').disabled).toBe(true)
    act(() => button(container, 'Download CV').click())
    expect(anchorClick).toHaveBeenCalledOnce()

    const checkbox = container.querySelector<HTMLInputElement>('input[type="checkbox"]')
    expect(checkbox).not.toBeNull()
    act(() => checkbox?.click())
    expect(button(container, 'Confirm & Create Candidate').disabled).toBe(false)
  })

  it('revokes temporary preview URLs on close and attachment changes', async () => {
    const view = renderModalWithRoot()
    await vi.waitFor(() => expect(createObjectURL).toHaveBeenCalledOnce())

    view.render({ ...attachment, id: 'attachment-2', fileName: 'Other CV.pdf' })
    await vi.waitFor(() => expect(fetchBlob).toHaveBeenCalledTimes(2))
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:resume-preview')

    act(() => view.root.unmount())
    roots.splice(roots.indexOf(view.root), 1)
    expect(revokeObjectURL).toHaveBeenCalledTimes(2)
  })
})

function renderModal(overrides: { onCreated?: (candidateId: string) => void } = {}) {
  return renderModalWithRoot(overrides).container
}

function renderModalWithRoot(overrides: { onCreated?: (candidateId: string) => void } = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)
  const render = (nextAttachment: CareersEmailAttachmentDTO = attachment) =>
    act(() =>
      root.render(
        <CareersEmailReviewModal
          message={message}
          attachment={nextAttachment}
          candidateName="Ada Applicant"
          onClose={() => undefined}
          onCreated={overrides.onCreated ?? (() => undefined)}
        />,
      ),
    )
  render()
  return { container, root, render }
}

function button(container: HTMLElement, label: string) {
  const found = [...container.querySelectorAll('button')].find(
    (candidate) => candidate.textContent?.trim() === label,
  )
  expect(found).toBeInstanceOf(HTMLButtonElement)
  return found as HTMLButtonElement
}
