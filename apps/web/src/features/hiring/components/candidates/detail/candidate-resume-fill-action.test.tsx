// @vitest-environment jsdom

import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const requestId = '33333333-3333-4333-8333-333333333333'
const jobId = '22222222-2222-4222-8222-222222222222'
const mocks = vi.hoisted(() => ({
  status: 'NOT_STARTED',
  errorMessage: null as string | null,
  fillJob: undefined as
    | {
        jobId: string
        status: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED'
        fill?: { name: string }
        errorMessage?: string
      }
    | undefined,
  startExtraction: vi.fn(),
  startFill: vi.fn(),
  toastError: vi.fn(),
}))

vi.mock('../../../api', () => ({
  useResumeExtraction: () => ({
    data: {
      status: mocks.status,
      errorMessage: mocks.errorMessage,
      extractedAt: null,
    },
  }),
  useStartResumeExtraction: () => ({ mutateAsync: mocks.startExtraction, isPending: false }),
  useStartCandidateResumeFill: () => ({ mutateAsync: mocks.startFill, isPending: false }),
  useCandidateResumeFillJob: () => ({ data: mocks.fillJob, error: null }),
}))
vi.mock('sonner', () => ({ toast: { error: mocks.toastError } }))

import { CandidateResumeFillAction } from './candidate-resume-fill-action'

const candidate = {
  id: 'candidate-1',
  resumeUrl: 'https://files.example.com/cv.pdf',
  resumeExtraction: { status: 'NOT_STARTED', errorMessage: null, extractedAt: null },
}

function render(isManager = true, onFillReady = vi.fn()) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  const rerender = () =>
    act(() =>
      root.render(
        <CandidateResumeFillAction
          candidate={candidate as never}
          isManager={isManager}
          onFillReady={onFillReady}
        />,
      ),
    )
  rerender()
  return { container, onFillReady, rerender, root }
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.stubGlobal('crypto', { randomUUID: vi.fn(() => requestId) })
  mocks.status = 'NOT_STARTED'
  mocks.errorMessage = null
  mocks.fillJob = undefined
  mocks.startExtraction.mockResolvedValue({ status: 'PENDING' })
  mocks.startFill.mockResolvedValue({ jobId, status: 'PENDING' })
})

afterEach(() => {
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

describe('CandidateResumeFillAction', () => {
  it('is hidden for non-managers', () => {
    expect(render(false).container.textContent).toBe('')
  })

  it('starts extraction only after the manager clicks', async () => {
    const view = render()
    await act(async () => {
      ;(view.container.querySelector('button') as HTMLButtonElement).click()
    })
    expect(mocks.startExtraction).toHaveBeenCalledWith('candidate-1')
    expect(mocks.startFill).not.toHaveBeenCalled()
  })

  it('disables the action while extraction is pending', () => {
    mocks.status = 'PROCESSING'
    const view = render()
    const button = view.container.querySelector('button') as HTMLButtonElement
    expect(button.disabled).toBe(true)
    expect(button.textContent).toContain('Extracting CV…')
  })

  it('starts and polls a fill job when Markdown is ready', async () => {
    mocks.status = 'EXTRACTED'
    const view = render()
    await act(async () => {
      ;(view.container.querySelector('button') as HTMLButtonElement).click()
    })
    expect(mocks.startFill).toHaveBeenCalledWith({ candidateId: 'candidate-1', requestId })
    expect(view.onFillReady).not.toHaveBeenCalled()
    expect(view.container.textContent).toContain('Preparing form…')
    expect((view.container.querySelector('button') as HTMLButtonElement).disabled).toBe(true)
  })

  it('applies a completed job exactly once', async () => {
    mocks.status = 'EXTRACTED'
    const view = render()
    await act(async () => {
      ;(view.container.querySelector('button') as HTMLButtonElement).click()
    })

    mocks.fillJob = { jobId, status: 'COMPLETED', fill: { name: 'Ada' } }
    view.rerender()
    view.rerender()
    expect(view.onFillReady).toHaveBeenCalledTimes(1)
    expect(view.onFillReady).toHaveBeenCalledWith({ name: 'Ada' })
  })

  it('shows a terminal job error and allows retry', async () => {
    mocks.status = 'EXTRACTED'
    const view = render()
    await act(async () => {
      ;(view.container.querySelector('button') as HTMLButtonElement).click()
    })

    mocks.fillJob = { jobId, status: 'FAILED', errorMessage: 'Fill failed' }
    view.rerender()
    expect(mocks.toastError).toHaveBeenCalledWith('Fill failed')
    expect((view.container.querySelector('button') as HTMLButtonElement).disabled).toBe(false)
  })
})
