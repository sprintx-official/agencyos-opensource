import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { RecorderAvailability } from '@agencyos/types'
import { fetchRecorderAvailability } from '../api'

const recorderAvailabilityKey = ['quick-meeting-recording-configuration']
export const recorderBusyMessage =
  'Recording bot is busy with another meeting. Try again when it finishes.'

export function useRecorderAvailability(enabled = true) {
  const client = useQueryClient()
  const query = useQuery<RecorderAvailability>({
    queryKey: recorderAvailabilityKey,
    queryFn: fetchRecorderAvailability,
    enabled,
    refetchInterval: 5000,
    retry: false,
  })
  function refresh(error?: unknown) {
    const response = error as { response?: { data?: { error?: { code?: string } } } } | undefined
    if (response?.response?.data?.error?.code === 'RECORDER_BUSY') {
      client.setQueryData<RecorderAvailability>(recorderAvailabilityKey, (old) =>
        old ? { ...old, busy: true, active: Math.max(old.active, old.limit) } : undefined,
      )
    }
    void client.invalidateQueries({ queryKey: recorderAvailabilityKey })
  }
  return { ...query, refresh }
}
