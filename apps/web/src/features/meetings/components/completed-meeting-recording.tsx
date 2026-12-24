import { useState, type ChangeEvent } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { MediaPlayer, MediaProvider } from '@vidstack/react'
import { DefaultVideoLayout, defaultLayoutIcons } from '@vidstack/react/player/layouts/default'
import { toast } from 'sonner'
import { extractErrorMessage } from '@/shared/lib/api'
import { fetchRecordingUrl } from '../api'
import { uploadCompletedMeetingRecording } from './completed-meeting-recording-upload'
import {
  getCompletedMeetingRecordingViewState,
  getMeetingRecordingFileValidationError,
  getMeetingRecordingUrlQueryKey,
} from './meeting-recording-state'

interface CompletedMeetingRecordingProps {
  meetingId: string
  recordingStorageKey?: string | null
  recordingMimeType?: string | null
  canManage: boolean
}

export function CompletedMeetingRecording({
  meetingId,
  recordingStorageKey,
  recordingMimeType,
  canManage,
}: CompletedMeetingRecordingProps) {
  const queryClient = useQueryClient()
  const [uploadingRecording, setUploadingRecording] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)

  const {
    data: recordingUrl,
    isError: recordingUrlError,
    isLoading: isLoadingUrl,
    refetch: refetchRecordingUrl,
  } = useQuery<string | null>({
    queryKey: getMeetingRecordingUrlQueryKey(meetingId, recordingStorageKey),
    queryFn: () => fetchRecordingUrl(meetingId),
    enabled: !!recordingStorageKey,
    staleTime: 30 * 60 * 1000,
  })

  const recordingViewState = getCompletedMeetingRecordingViewState({
    hasRecording: !!recordingStorageKey,
    recordingUrl,
    isUrlLoading: isLoadingUrl,
    isUrlError: recordingUrlError,
  })

  async function handleRecordingUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file || !canManage || recordingStorageKey || uploadingRecording) return

    const validationError = getMeetingRecordingFileValidationError({
      type: file.type,
      size: file.size,
    })
    if (validationError) {
      toast.error(validationError)
      event.target.value = ''
      return
    }

    setUploadingRecording(true)
    setUploadProgress(0)
    try {
      await uploadCompletedMeetingRecording({
        meetingId,
        file,
        queryClient,
        onProgress: setUploadProgress,
      })
    } catch (error: unknown) {
      toast.error(extractErrorMessage(error, 'Failed to upload recording'))
    } finally {
      setUploadingRecording(false)
      setUploadProgress(0)
      event.target.value = ''
    }
  }

  if (recordingViewState === 'loading-existing') {
    return (
      <div className="w-full h-full flex items-center justify-center">
        <div className="w-6 h-6 border-2 border-border border-t-ink rounded-full animate-spin" />
      </div>
    )
  }

  if (recordingViewState === 'player' && recordingUrl) {
    return recordingMimeType?.startsWith('audio/') ? (
      <div className="flex h-full items-center justify-center bg-white px-6">
        <audio controls src={recordingUrl} className="w-full" />
      </div>
    ) : (
      <MediaPlayer src={recordingUrl} viewType="video" className="w-full h-full">
        <MediaProvider />
        <DefaultVideoLayout icons={defaultLayoutIcons} />
      </MediaPlayer>
    )
  }

  if (recordingViewState === 'unavailable-existing') {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center gap-3 px-6 text-center text-white/70">
        <svg
          width="32"
          height="32"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <polygon points="23 7 16 12 23 17 23 7" />
          <rect x="1" y="5" width="15" height="14" rx="2" />
        </svg>
        <div className="space-y-1">
          <p className="text-sm font-medium text-white/85">Recording unavailable</p>
          <p className="max-w-sm text-xs leading-5 text-white/55">
            The recording is saved, but the playback link could not be loaded.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void refetchRecordingUrl()}
          className="rounded-md border border-white/15 px-3 py-1.5 text-xs font-medium text-white/80 transition-colors hover:bg-white/10 hover:text-white"
        >
          Retry
        </button>
      </div>
    )
  }

  if (uploadingRecording) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center gap-3 px-6 text-center text-white/70">
        <div className="w-full max-w-xs bg-white/15 rounded-full h-2">
          <div
            className="bg-white h-2 rounded-full transition-all duration-300"
            style={{ width: `${uploadProgress}%` }}
          />
        </div>
        <p className="text-xs">{uploadProgress}% uploaded</p>
      </div>
    )
  }

  if (!canManage) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-white/60">
        <p className="text-xs">No recording available</p>
      </div>
    )
  }

  return (
    <label
      data-manage="meetings"
      className="w-full h-full flex flex-col items-center justify-center gap-2 text-white/70 cursor-pointer hover:bg-white/5 transition-colors"
    >
      <svg
        width="32"
        height="32"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
        <polyline points="17 8 12 3 7 8" />
        <line x1="12" y1="3" x2="12" y2="15" />
      </svg>
      <p className="text-sm font-medium text-white/85">Upload video recording</p>
      <p className="text-xs text-white/50">MP4, WebM, MOV, AVI, or MKV — up to 50GB</p>
      <input
        data-manage="meetings"
        type="file"
        accept="video/mp4,video/webm,video/quicktime,video/x-msvideo,video/x-matroska,audio/webm,audio/mp4"
        onChange={handleRecordingUpload}
        className="hidden"
      />
    </label>
  )
}
