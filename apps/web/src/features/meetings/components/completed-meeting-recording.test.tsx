// @vitest-environment jsdom

import { renderToStaticMarkup } from 'react-dom/server'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'
import { toast } from 'sonner'
import { uploadMeetingRecording } from '../meeting-recording-upload'
import { CompletedMeetingRecording } from './completed-meeting-recording'
import { uploadCompletedMeetingRecording } from './completed-meeting-recording-upload'

vi.mock('sonner', () => ({
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}))

vi.mock('../meeting-recording-upload', () => ({
  uploadMeetingRecording: vi.fn(),
}))

describe('CompletedMeetingRecording', () => {
  it('shows an upload control for a manageable completed meeting without a recording', () => {
    const html = renderToStaticMarkup(
      <QueryClientProvider client={new QueryClient()}>
        <CompletedMeetingRecording meetingId="meeting-1" canManage recordingStorageKey={null} />
      </QueryClientProvider>,
    )

    expect(html).toContain('Upload video recording')
    expect(html).toContain('up to 50GB')
  })

  it('keeps the empty state read-only when the user cannot manage the meeting', () => {
    const html = renderToStaticMarkup(
      <QueryClientProvider client={new QueryClient()}>
        <CompletedMeetingRecording
          meetingId="meeting-1"
          canManage={false}
          recordingStorageKey={null}
        />
      </QueryClientProvider>,
    )

    expect(html).toContain('No recording available')
    expect(html).not.toContain('Upload video recording')
  })
})

describe('uploadCompletedMeetingRecording', () => {
  it('invalidates recording queries and shows success after upload completes', async () => {
    const queryClient = new QueryClient()
    const invalidateQueries = vi.spyOn(queryClient, 'invalidateQueries')
    const file = new File(['recording'], 'meeting.mp4', { type: 'video/mp4' })
    vi.mocked(uploadMeetingRecording).mockResolvedValueOnce({ id: 'meeting-1' })

    await uploadCompletedMeetingRecording({
      meetingId: 'meeting-1',
      file,
      queryClient,
    })

    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: ['meetings', 'meeting-1'] })
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: ['meetings'] })
    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: ['meeting-recording-url', 'meeting-1'],
    })
    expect(toast.success).toHaveBeenCalledWith('Recording uploaded')
  })
})
