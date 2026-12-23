// @vitest-environment jsdom

import { act } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DOCX_MIME_TYPE } from '@/shared/components/file-preview/file-preview-types'
import { PreviewModal } from './preview-modal'
import type { FileRecord } from '../types'

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const mocks = vi.hoisted(() => ({ apiGet: vi.fn(), preview: vi.fn() }))

vi.mock('@/shared/lib/api', () => ({ api: { get: mocks.apiGet }, API_BASE_URL: 'http://test' }))
vi.mock('@/shared/lib/auth', () => ({
  useAuthStore: (selector: (state: unknown) => unknown) =>
    selector({ user: { id: 'user-1', role: 'OWNER' } }),
}))
vi.mock('@/shared/components/modal', () => ({
  Modal: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}))
vi.mock('@/shared/components/file-preview/file-preview-content', () => ({
  FilePreviewContent: (props: unknown) => {
    mocks.preview(props)
    return <div data-file-preview-content />
  },
}))
vi.mock('./file-icon', () => ({ FileIcon: () => <div /> }))
vi.mock('../hooks/use-file-share-dialog', () => ({
  useFileShareDialog: () => ({ candidates: [], people: [], onAdd: () => {}, onRemove: () => {} }),
}))

const roots: Root[] = []

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
  vi.clearAllMocks()
})

describe('PreviewModal', () => {
  it('routes a DOCX signed URL and metadata to shared preview content', async () => {
    mocks.apiGet.mockResolvedValue({ data: { data: { previewUrl: 'https://files.example/docx' } } })
    renderModal(docxFile)

    await vi.waitFor(() => expect(mocks.preview).toHaveBeenCalledOnce())
    expect(mocks.preview).toHaveBeenCalledWith(
      expect.objectContaining({
        file: {
          fileId: docxFile.id,
          fileName: docxFile.fileName,
          fileSize: docxFile.fileSize,
          mimeType: DOCX_MIME_TYPE,
          url: 'https://files.example/docx',
        },
      }),
    )
  })
})

const docxFile: FileRecord = {
  id: 'file-1',
  fileName: 'Brief.docx',
  fileType: 'DOCUMENT',
  mimeType: DOCX_MIME_TYPE,
  fileSize: 2048,
  storageUrl: 'files/brief.docx',
  uploadedById: 'user-1',
  createdAt: '2026-08-27T00:00:00.000Z',
}

function renderModal(file: FileRecord) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)
  const client = new QueryClient()
  act(() =>
    root.render(
      <QueryClientProvider client={client}>
        <PreviewModal file={file} onClose={() => {}} onDownload={() => {}} />
      </QueryClientProvider>,
    ),
  )
}
