// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CareersEmailCandidateDTO } from '../../types'

const state = vi.hoisted(() => ({
  integration: {} as Record<string, unknown>,
  messages: {} as Record<string, unknown>,
}))
const mutations = vi.hoisted(() => ({ bulkImport: vi.fn(), bulkDismiss: vi.fn() }))
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }))

vi.mock('../../api', () => ({
  useCareersEmailIntegration: () => state.integration,
  useCareersEmailCandidates: () => state.messages,
  useBulkImportCareersEmailCandidates: () => ({
    mutateAsync: mutations.bulkImport,
    isPending: false,
  }),
  useBulkDismissCareersEmailCandidates: () => ({
    mutateAsync: mutations.bulkDismiss,
    isPending: false,
  }),
}))
vi.mock('sonner', () => ({ toast }))
vi.mock('./careers-email-review-modal', () => ({
  CareersEmailReviewModal: ({
    attachment,
    candidateName,
  }: {
    attachment: { id: string }
    candidateName: string
  }) => <div data-review-modal={`${attachment.id}:${candidateName}`} />,
}))

import { CareersEmailImportList } from './careers-email-import-list'

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const roots: Root[] = []
const message: CareersEmailCandidateDTO = {
  messageId: 'message-1',
  proposedName: 'Ada Applicant',
  senderEmail: 'ada@example.com',
  subject: 'Application for Acme',
  receivedAt: '2026-08-20T10:00:00.000Z',
  attachments: [
    { id: 'portfolio', fileName: 'Portfolio.pdf', mimeType: 'application/pdf', size: 100 },
    { id: 'cv', fileName: 'Ada CV.pdf', mimeType: 'application/pdf', size: 200 },
  ],
  defaultAttachmentId: 'cv',
}
const secondMessage: CareersEmailCandidateDTO = {
  messageId: 'message-2',
  proposedName: 'Grace Applicant',
  senderEmail: 'grace@example.com',
  subject: 'Backend application',
  receivedAt: '2026-08-19T10:00:00.000Z',
  attachments: [
    { id: 'grace-cv', fileName: 'Grace CV.pdf', mimeType: 'application/pdf', size: 300 },
  ],
  defaultAttachmentId: 'grace-cv',
}

beforeEach(() => {
  state.integration = {
    data: { configured: true, mailbox: 'careers@example.com' },
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }
  state.messages = {
    data: [message],
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }
  mutations.bulkImport.mockResolvedValue({ results: [] })
  mutations.bulkDismiss.mockResolvedValue({ dismissedMessageIds: [] })
})

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
  vi.clearAllMocks()
})

describe('CareersEmailImportList', () => {
  it('shows the disabled integration state without querying candidate rows', () => {
    state.integration = {
      data: { configured: false, mailbox: null },
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    }

    const container = renderList()

    expect(container.textContent).toContain('Careers email is not configured')
  })

  it('keeps one editable draft per message and opens the selected CV for review', async () => {
    const container = renderList()
    await act(async () => {})

    const name = container.querySelector<HTMLInputElement>('input[aria-label="Candidate name"]')!
    expect(resumeTrigger(container).textContent).toContain('Ada CV.pdf')

    act(() => {
      setInputValue(name, 'Ada Lovelace')
      name.dispatchEvent(new Event('input', { bubbles: true }))
    })
    chooseResume(container, 'Portfolio.pdf')
    act(() => button(container, 'Review & Create').click())

    expect(container.querySelector('[data-review-modal]')?.getAttribute('data-review-modal')).toBe(
      'portfolio:Ada Lovelace',
    )
  })

  it('renders empty and retryable failure states', () => {
    state.messages = {
      data: undefined,
      isLoading: false,
      isError: true,
      refetch: vi.fn(),
    }
    const failure = renderList()
    expect(failure.textContent).toContain('Could not fetch careers email')
    act(() => button(failure, 'Retry').click())
    expect(state.messages.refetch).toHaveBeenCalledOnce()

    act(() => roots.pop()?.unmount())
    document.body.replaceChildren()
    state.messages = { data: [], isLoading: false, isError: false, refetch: vi.fn() }
    const empty = renderList()
    expect(empty.textContent).toContain('No new candidate emails')
  })

  it('creates selected rows from current drafts and keeps only failures selected', async () => {
    state.messages = { ...state.messages, data: [message, secondMessage] }
    mutations.bulkImport.mockResolvedValue({
      results: [
        { messageId: 'message-1', status: 'CREATED', candidateId: 'candidate-1' },
        {
          messageId: 'message-2',
          status: 'FAILED',
          code: 'NOT_FOUND',
          message: 'Email is no longer available',
        },
      ],
    })
    const container = renderList()
    const name = container.querySelector<HTMLInputElement>('input[aria-label="Candidate name"]')!

    act(() => {
      setInputValue(name, 'Ada Lovelace')
      name.dispatchEvent(new Event('input', { bubbles: true }))
    })
    chooseResume(container, 'Portfolio.pdf')
    act(() => checkbox(container, 'Select all applications').click())
    await act(async () => button(container, 'Create selected').click())

    expect(mutations.bulkImport).toHaveBeenCalledWith([
      { messageId: 'message-1', attachmentId: 'portfolio', name: 'Ada Lovelace' },
      { messageId: 'message-2', attachmentId: 'grace-cv', name: 'Grace Applicant' },
    ])
    expect(toast.success).toHaveBeenCalledWith('1 candidate created, 1 failed')
    expect(container.textContent).toContain('Email is no longer available')
    expect(checkbox(container, 'Select Ada Applicant').checked).toBe(false)
    expect(checkbox(container, 'Select Grace Applicant').checked).toBe(true)
  })

  it('dismisses selected rows without deleting mailbox email', async () => {
    mutations.bulkDismiss.mockResolvedValue({ dismissedMessageIds: ['message-1'] })
    const container = renderList()

    act(() => checkbox(container, 'Select Ada Applicant').click())
    act(() => button(container, 'Dismiss selected').click())
    expect(document.body.textContent).toContain('The original mailbox emails will not be deleted.')
    await act(async () => button(document.body, 'Dismiss applications').click())

    expect(mutations.bulkDismiss).toHaveBeenCalledWith(['message-1'])
  })
})

function resumeTrigger(container: HTMLElement) {
  return container.querySelector<HTMLButtonElement>('button[aria-label="Resume attachment"]')!
}

function chooseResume(container: HTMLElement, label: string) {
  act(() => resumeTrigger(container).click())
  const option = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find(
    (b) => b.textContent?.trim() === label,
  )!
  act(() => option.click())
}

function renderList() {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)
  act(() =>
    root.render(
      <CareersEmailImportList onBack={() => undefined} onOpenCandidate={() => undefined} />,
    ),
  )
  return container
}

function button(container: HTMLElement, label: string) {
  const found = [...container.querySelectorAll('button')].find(
    (candidate) => candidate.textContent?.trim() === label,
  )
  expect(found).toBeInstanceOf(HTMLButtonElement)
  return found as HTMLButtonElement
}

function setInputValue(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
  setter?.call(input, value)
}

function checkbox(container: HTMLElement, label: string): HTMLInputElement {
  const found = container.querySelector<HTMLInputElement>(`input[aria-label="${label}"]`)
  expect(found).toBeInstanceOf(HTMLInputElement)
  return found as HTMLInputElement
}
