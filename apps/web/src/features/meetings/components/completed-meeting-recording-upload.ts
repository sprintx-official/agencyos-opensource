import type { QueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { uploadMeetingRecording } from '../meeting-recording-upload'

export async function uploadCompletedMeetingRecording({
  meetingId,
  file,
  queryClient,
  onProgress,
}: {
  meetingId: string
  file: File
  queryClient: QueryClient
  onProgress?: (percent: number) => void
}) {
  await uploadMeetingRecording({ meetingId, file, onProgress })
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: ['meetings', meetingId] }),
    queryClient.invalidateQueries({ queryKey: ['meetings'] }),
    queryClient.invalidateQueries({ queryKey: ['meeting-recording-url', meetingId] }),
  ])
  toast.success('Recording uploaded')
}
