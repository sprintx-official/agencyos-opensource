// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { MessageInfo } from '../types'
import { MessageBubble } from './message-bubble'

globalThis.IS_REACT_ACT_ENVIRONMENT = true

vi.mock('./message-attachments', () => ({
  AttachmentPreview: ({ children }: { children: (state: unknown) => React.ReactNode }) =>
    children({ status: 'ready', url: 'https://files.example/attachment' }),
  GigCard: () => null,
}))
vi.mock('@/shared/components/file-preview/file-preview-modal', () => ({
  FilePreviewModal: ({ files }: { files: Array<{ fileName: string }> }) => (
    <div data-file-preview-modal>{files[0].fileName}</div>
  ),
}))

const roots: Root[] = []

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
})

describe('MessageBubble DOCX preview', () => {
  it('shows conversation video attachments inline', () => {
    const container = renderMessage('Demo.mp4', 'VIDEO')
    expect(container.querySelector('[aria-label="Video: Demo.mp4"]')).not.toBeNull()
    expect(container.querySelector('[data-file-preview-modal]')).toBeNull()
  })
  it('opens a DOCX attachment in the shared modal', () => {
    const container = renderMessage('Brief.docx')
    const link = findAttachmentLink(container, 'Brief.docx')

    act(() => link.click())

    expect(container.querySelector('[data-file-preview-modal]')?.textContent).toBe('Brief.docx')
  })

  it('leaves legacy DOC attachments as external links', () => {
    const container = renderMessage('Legacy.doc')
    const link = findAttachmentLink(container, 'Legacy.doc')

    expect(link.target).toBe('_blank')
    expect(link.href).toBe('https://files.example/attachment')
    expect(container.querySelector('[data-file-preview-modal]')).toBeNull()
  })
})

function renderMessage(fileName: string, fileType = 'DOCUMENT') {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)
  const msg = {
    id: 'message-1',
    content: '',
    sentAt: '2026-08-27T00:00:00.000Z',
    senderType: 'TEAM_MEMBER',
    attachments: [{ id: 'file-1', fileName, fileType, fileSize: 2048 }],
  } as MessageInfo
  act(() => root.render(<MessageBubble msg={msg} showAvatar={false} showSenderName={false} />))
  return container
}

function findAttachmentLink(container: HTMLElement, fileName: string) {
  const label = [...container.querySelectorAll('span')].find(
    (span) => span.textContent === fileName,
  )
  const link = label?.closest('a')
  expect(link).not.toBeNull()
  return link as HTMLAnchorElement
}
