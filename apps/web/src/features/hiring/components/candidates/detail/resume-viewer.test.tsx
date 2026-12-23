// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CandidateDTO } from '../../../types'
import { ResumeViewer } from './resume-viewer'

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const mocks = vi.hoisted(() => ({
  apiGet: vi.fn(),
  documentFile: vi.fn(),
}))

vi.mock('@/shared/lib/api', () => ({ api: { get: mocks.apiGet } }))

vi.mock('@/shared/components/file-preview/docx-viewer', () => ({
  DocxViewer: ({ file }: { file: { fileName: string; url: string } }) => (
    <div data-docx-viewer data-url={file.url}>
      {file.fileName}
    </div>
  ),
}))
vi.mock('react-pdf', () => ({
  Document: ({ file, children }: { file: unknown; children: React.ReactNode }) => {
    mocks.documentFile(file)
    return <div>{children}</div>
  },
  Page: () => <div />,
  pdfjs: { GlobalWorkerOptions: {} },
}))

const roots: Root[] = []

beforeEach(() => {
  vi.clearAllMocks()
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  )
})

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
  vi.unstubAllGlobals()
})

describe('ResumeViewer', () => {
  it('loads PDF bytes through the authenticated candidate endpoint', async () => {
    mocks.apiGet.mockResolvedValue({
      data: Uint8Array.from([37, 80, 68, 70]).buffer,
    })

    renderResume({
      ...candidate,
      resumeFileName: 'Candidate Resume.pdf',
      resumeUrl: 'https://private-r2.example/resume.pdf',
    })
    await flushEffects()

    expect(mocks.apiGet).toHaveBeenCalledWith('/hiring/candidates/candidate-1/resume', {
      responseType: 'arraybuffer',
      signal: expect.any(AbortSignal),
    })
    expect(mocks.documentFile).toHaveBeenCalledOnce()
    expect(mocks.documentFile.mock.calls[0][0]).toBeInstanceOf(Blob)
    expect(mocks.apiGet).toHaveBeenCalledOnce()
    expect(document.querySelector('[aria-label="PDF preview controls"]')).not.toBeNull()
  })

  it('keeps the direct download fallback when authenticated PDF loading fails', async () => {
    mocks.apiGet.mockRejectedValue(new Error('Resume request failed'))

    const container = renderResume({
      ...candidate,
      resumeFileName: 'Candidate Resume.pdf',
      resumeUrl: 'https://private-r2.example/resume.pdf',
    })
    await flushEffects()

    expect(container.textContent).toContain('Error loading resume')
    expect(container.querySelector('a')?.getAttribute('href')).toBe(
      'https://private-r2.example/resume.pdf',
    )
  })

  it('uses the shared viewer for DOCX resumes', () => {
    const container = renderResume({
      ...candidate,
      resumeFileName: 'Resume.docx',
      resumeUrl: 'https://files.example/resume.docx',
    })

    const viewer = container.querySelector('[data-docx-viewer]')
    expect(viewer?.textContent).toBe('Resume.docx')
    expect(viewer?.getAttribute('data-url')).toBe('https://files.example/resume.docx')
  })

  it('keeps legacy DOC resumes download-only', () => {
    const container = renderResume({
      ...candidate,
      resumeFileName: 'Resume.doc',
      resumeUrl: 'https://files.example/resume.doc',
    })

    expect(container.textContent).toContain('DOC files cannot be previewed')
    expect(container.querySelector('[data-docx-viewer]')).toBeNull()
  })
})

const candidate = {
  id: 'candidate-1',
  name: 'Candidate',
  resumeFileName: null,
  resumeUrl: null,
} as CandidateDTO

function renderResume(value: CandidateDTO) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)
  act(() => root.render(<ResumeViewer candidate={value} />))
  return container
}

async function flushEffects() {
  await act(async () => {
    await import('@/shared/components/file-preview/pdf-preview-surface')
    await Promise.resolve()
    await Promise.resolve()
  })
}
