import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/shared/lib/api'

export function useMarkNotificationRead() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => api.patch(`/notifications/${id}/read`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] })
    },
  })
}

export function useMarkAllNotificationsRead(onDone: () => void) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => api.patch('/notifications/read-all'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] })
      onDone()
    },
  })
}

export function useJoinScheduledHuddle() {
  return useMutation({
    mutationFn: (meetingId: string) =>
      api
        .post<{
          data: { conversationId: string; huddleId: string }
        }>(`/meetings/${meetingId}/join-huddle`)
        .then((res) => res.data.data),
  })
}

export function useAccessRequestDecision() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      requestId,
      decision,
    }: {
      requestId: string
      decision: 'grant' | 'deny'
    }) => {
      const res = await api.get<{ data: { docId: string } }>(`/access-requests/${requestId}`)
      await api.post(`/docs/${res.data.data.docId}/access-requests/${requestId}/${decision}`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] })
    },
  })
}
