import { useCallback, type Dispatch, type SetStateAction } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { api } from '@/shared/lib/api'
import type { MessageInfo } from './types'
import { insertFileMessage, uploadImportAttachment } from './api'
import { createUploadProgressToast } from './upload-progress-toast'

interface MessagePage {
  messages: MessageInfo[]
  hasMore: boolean
}

type SetMessages = Dispatch<SetStateAction<MessageInfo[]>>

const sortBySentAt = (a: MessageInfo, b: MessageInfo) =>
  new Date(a.sentAt).getTime() - new Date(b.sentAt).getTime()

export async function fetchMessagePage(convId: string, cursor?: string): Promise<MessagePage> {
  const res = await api.get(`/import/conversations/${convId}/messages`, {
    params: { limit: 50, direction: 'older', ...(cursor ? { cursor } : {}) },
  })
  return res.data.data as MessagePage
}

export function useMessagePage(convId: string) {
  return useQuery({
    queryKey: ['messages', convId],
    queryFn: () => fetchMessagePage(convId),
  })
}

export function useTeamMembers() {
  return useQuery<{ id: string; firstName: string; lastName: string }[]>({
    queryKey: ['team-members'],
    queryFn: async () => {
      const res = await api.get('/users', { params: { status: 'ACTIVE' } })
      return res.data.data
    },
    staleTime: 5 * 60 * 1000,
  })
}

export function useAccountContacts(accountId: string | null | undefined) {
  return useQuery<{ id: string; name: string; email: string }[]>({
    queryKey: ['account-contacts', accountId],
    queryFn: async () => {
      const res = await api.get(`/accounts/${accountId}/contacts`)
      return res.data.data
    },
    staleTime: 5 * 60 * 1000,
  })
}

export function useMessageMutations(convId: string, setAllMessages: SetMessages) {
  const queryClient = useQueryClient()

  const patchMutation = useMutation({
    mutationFn: async ({ id, payload }: { id: string; payload: Record<string, unknown> }) =>
      (await api.patch(`/import/messages/${id}`, payload)).data.data as MessageInfo,
    onSuccess: (updated, { id }) => {
      setAllMessages((prev) =>
        prev.map((m) => (m.id === id ? { ...m, ...updated } : m)).sort(sortBySentAt),
      )
    },
  })

  const insertMutation = useMutation({
    mutationFn: async (payload: Record<string, unknown>) =>
      (await api.post(`/import/conversations/${convId}/messages`, payload)).data
        .data as MessageInfo,
    onSuccess: (msg) => setAllMessages((prev) => [...prev, msg].sort(sortBySentAt)),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/import/messages/${id}`),
    onSuccess: (_res, id) => setAllMessages((prev) => prev.filter((m) => m.id !== id)),
  })

  const insertFileMutation = useMutation({
    mutationFn: insertFileMessage,
    onSuccess: (msg) => {
      setAllMessages((prev) => [...prev, msg].sort(sortBySentAt))
      queryClient.invalidateQueries({ queryKey: ['messages', convId] })
    },
  })

  const uploadMutation = useMutation({
    mutationFn: uploadImportAttachment,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['messages', convId] }),
  })

  const patchMessage = useCallback(
    async (id: string, payload: Record<string, unknown>, noun: string) => {
      try {
        await patchMutation.mutateAsync({ id, payload })
        toast.success(`${noun} updated`)
        return true
      } catch {
        toast.error(`Failed to update ${noun.toLowerCase()}`)
        return false
      }
    },
    [patchMutation],
  )

  const insertMessage = useCallback(
    async (payload: Record<string, unknown>) => {
      try {
        const msg = await insertMutation.mutateAsync(payload)
        toast.success('Message added')
        return msg
      } catch {
        toast.error('Failed to add message')
        return null
      }
    },
    [insertMutation],
  )

  const deleteMessage = useCallback(
    async (id: string) => {
      try {
        await deleteMutation.mutateAsync(id)
        toast.success('Message deleted')
      } catch {
        toast.error('Failed to delete message')
      }
    },
    [deleteMutation],
  )

  const insertFile = useCallback(
    async (position: 'before' | 'after', anchorMsg: MessageInfo, file: File) => {
      const uploadToast = createUploadProgressToast(file.name)
      try {
        await insertFileMutation.mutateAsync({
          conversationId: convId,
          position,
          anchorMsg,
          file,
          onProgress: uploadToast.onProgress,
        })
        uploadToast.success(`${file.name} added`)
      } catch (err) {
        uploadToast.error(err, 'Failed to insert file')
      }
    },
    [convId, insertFileMutation],
  )

  const uploadFile = useCallback(
    async (messageId: string, file: File) => {
      const uploadToast = createUploadProgressToast(file.name)
      try {
        await uploadMutation.mutateAsync({ messageId, file, onProgress: uploadToast.onProgress })
        uploadToast.success(`${file.name} uploaded`)
      } catch (err) {
        uploadToast.error(err, 'Upload failed')
      }
    },
    [uploadMutation],
  )

  return { patchMessage, insertMessage, deleteMessage, insertFile, uploadFile }
}

export function useUpdateImportedConversation(convId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      api.patch(`/import/conversations/${convId}`, payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['conversations'] }),
  })
}
