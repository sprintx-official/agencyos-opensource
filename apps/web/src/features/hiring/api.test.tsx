// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'

const apiMock = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }))
vi.mock('@/shared/lib/api', () => ({ api: apiMock }))

import {
  CAREERS_EMAIL_QUERY_KEY,
  fetchCareersEmailAttachmentBlob,
  useBulkDismissCareersEmailCandidates,
  useBulkImportCareersEmailCandidates,
  useCareersEmailCandidates,
  useImportCareersEmailCandidate,
} from './api'

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const roots: Root[] = []

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
  vi.clearAllMocks()
})

describe('careers email hiring API', () => {
  it('fetches attachment bytes through the authenticated API as a blob', async () => {
    const blob = new Blob(['resume'], { type: 'application/pdf' })
    apiMock.post.mockResolvedValue({ data: blob })

    const result = await fetchCareersEmailAttachmentBlob({
      messageId: 'message-1',
      attachmentId: 'attachment-1',
    })

    expect(result).toBe(blob)
    expect(apiMock.post).toHaveBeenCalledWith(
      '/hiring/careers-email/preview',
      { messageId: 'message-1', attachmentId: 'attachment-1' },
      { responseType: 'blob' },
    )
  })

  it('does not fetch mailbox messages until the import view enables the query', async () => {
    renderWithClient(<MessagesHarness enabled={false} />)
    await act(async () => {})

    expect(apiMock.get).not.toHaveBeenCalled()
  })

  it('invalidates mailbox and candidate data after a successful import', async () => {
    apiMock.post.mockResolvedValue({ data: { data: { id: 'candidate-1' } } })
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const invalidate = vi.spyOn(client, 'invalidateQueries')
    let importCandidate:
      | ((input: { messageId: string; attachmentId: string; name: string }) => Promise<unknown>)
      | undefined

    function Harness() {
      const mutation = useImportCareersEmailCandidate()
      importCandidate = mutation.mutateAsync
      return null
    }

    renderWithClient(<Harness />, client)
    await act(async () => {
      await importCandidate?.({
        messageId: 'message-1',
        attachmentId: 'attachment-1',
        name: 'Ada Applicant',
      })
    })

    expect(invalidate).toHaveBeenCalledWith({ queryKey: CAREERS_EMAIL_QUERY_KEY })
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['hiring', 'candidates'] })
  })

  it('refreshes mailbox data when another HR already imported the email', async () => {
    apiMock.post.mockRejectedValue(new Error('Already imported'))
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    })
    const invalidate = vi.spyOn(client, 'invalidateQueries')
    let importCandidate:
      | ((input: { messageId: string; attachmentId: string; name: string }) => Promise<unknown>)
      | undefined

    function Harness() {
      importCandidate = useImportCareersEmailCandidate().mutateAsync
      return null
    }

    renderWithClient(<Harness />, client)
    await act(async () => {
      await importCandidate?.({
        messageId: 'message-1',
        attachmentId: 'attachment-1',
        name: 'Ada Applicant',
      }).catch(() => undefined)
    })

    expect(invalidate).toHaveBeenCalledWith({ queryKey: CAREERS_EMAIL_QUERY_KEY })
  })

  it('posts bulk imports and refreshes mailbox and candidate queries', async () => {
    const items = [{ messageId: 'message-1', attachmentId: 'attachment-1', name: 'Ada Applicant' }]
    apiMock.post.mockResolvedValue({ data: { data: { results: [] } } })
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const invalidate = vi.spyOn(client, 'invalidateQueries')
    let bulkImport: ((input: typeof items) => Promise<unknown>) | undefined

    function Harness() {
      bulkImport = useBulkImportCareersEmailCandidates().mutateAsync
      return null
    }

    renderWithClient(<Harness />, client)
    await act(async () => {
      await bulkImport?.(items)
    })

    expect(apiMock.post).toHaveBeenCalledWith('/hiring/careers-email/import/bulk', { items })
    expect(invalidate).toHaveBeenCalledWith({ queryKey: CAREERS_EMAIL_QUERY_KEY })
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['hiring', 'candidates'] })
  })

  it('posts bulk dismissals and refreshes mailbox queries', async () => {
    apiMock.post.mockResolvedValue({ data: { data: { dismissedMessageIds: ['message-1'] } } })
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const invalidate = vi.spyOn(client, 'invalidateQueries')
    let dismiss: ((input: string[]) => Promise<unknown>) | undefined

    function Harness() {
      dismiss = useBulkDismissCareersEmailCandidates().mutateAsync
      return null
    }

    renderWithClient(<Harness />, client)
    await act(async () => {
      await dismiss?.(['message-1'])
    })

    expect(apiMock.post).toHaveBeenCalledWith('/hiring/careers-email/dismiss/bulk', {
      messageIds: ['message-1'],
    })
    expect(invalidate).toHaveBeenCalledWith({ queryKey: CAREERS_EMAIL_QUERY_KEY })
  })
})

function MessagesHarness({ enabled }: { enabled: boolean }) {
  useCareersEmailCandidates(enabled)
  return null
}

function renderWithClient(node: React.ReactNode, client = new QueryClient()) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)
  act(() => root.render(<QueryClientProvider client={client}>{node}</QueryClientProvider>))
}
