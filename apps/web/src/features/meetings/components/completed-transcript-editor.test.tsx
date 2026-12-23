// @vitest-environment jsdom

import { renderToStaticMarkup } from 'react-dom/server'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'
import { api } from '@/shared/lib/api'
import type { MeetingInfo } from '../types'
import { CompletedTranscriptEditor } from './completed-transcript-editor'
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
vi.mock('@/shared/lib/api', () => ({ api: { put: vi.fn(), post: vi.fn() } }))

const meeting = {
  id: 'meeting-1',
  title: 'Weekly sync',
  startTime: '2026-09-07T16:00:00.000Z',
  endTime: '2026-09-07T16:30:00.000Z',
  platform: 'OTHER',
  meetingType: 'TEAM_MEETING',
  transcript: 'Existing transcript',
  keyOutcomes: 'Existing outcomes',
  createdById: 'user-1',
  createdAt: '2026-09-01T10:00:00.000Z',
} satisfies MeetingInfo

describe('CompletedTranscriptEditor', () => {
  it('saves manually entered text without requiring a recording', async () => {
    vi.mocked(api.put).mockResolvedValue({ data: {} })
    const client = new QueryClient()
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    const onSaved = vi.fn()
    try {
      await act(async () => {
        root.render(
          <QueryClientProvider client={client}>
            <CompletedTranscriptEditor
              meeting={{ ...meeting, transcript: null, keyOutcomes: null }}
              canManage
              onSaved={onSaved}
            />
          </QueryClientProvider>,
        )
      })
      await act(async () => {
        container.querySelector<HTMLButtonElement>('[aria-label="Add transcript"]')!.click()
      })
      await act(async () => {
        const input = container.querySelector('textarea')!
        Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(
          input,
          'Client agreed to the next milestone.',
        )
        input.dispatchEvent(new Event('input', { bubbles: true }))
      })
      await act(async () => {
        Array.from(container.querySelectorAll('button'))
          .find((button) => button.textContent === 'Save changes')!
          .click()
      })
      expect(api.put).toHaveBeenCalledWith('/meetings/meeting-1/transcript', {
        transcript: 'Client agreed to the next milestone.',
        keyOutcomes: '',
      })
      expect(onSaved).toHaveBeenCalledOnce()
      expect(container.querySelector('textarea')).toBeNull()
    } finally {
      await act(async () => root.unmount())
      container.remove()
      client.clear()
      vi.clearAllMocks()
    }
  })

  it('offers manual transcript entry without a recording', () => {
    const html = renderToStaticMarkup(
      <QueryClientProvider client={new QueryClient()}>
        <CompletedTranscriptEditor
          meeting={{ ...meeting, transcript: null }}
          canManage
          onSaved={() => {}}
        />
      </QueryClientProvider>,
    )

    expect(html).toContain('Add transcript')
    expect(html).not.toContain('Generate transcript')
  })

  it('does not expose transcript editing to read-only users', () => {
    const html = renderToStaticMarkup(
      <QueryClientProvider client={new QueryClient()}>
        <CompletedTranscriptEditor meeting={meeting} canManage={false} onSaved={() => {}} />
      </QueryClientProvider>,
    )

    expect(html).toContain('Existing transcript')
    expect(html).not.toContain('Edit transcript')
  })

  it('renders transcript and key outcome fields while editing', () => {
    const html = renderToStaticMarkup(
      <QueryClientProvider client={new QueryClient()}>
        <CompletedTranscriptEditor meeting={meeting} canManage initialEditing onSaved={() => {}} />
      </QueryClientProvider>,
    )

    expect(html).toContain('Save changes')
    expect(html).toContain('Key outcomes')
    expect(html).toContain('Existing transcript')
  })
})
