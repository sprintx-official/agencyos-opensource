import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { trashApi } from '../api/trash.api'

export function useTrash() {
  const qc = useQueryClient()

  const query = useQuery({
    queryKey: ['trash'],
    queryFn: trashApi.list,
  })

  const restoreMutation = useMutation({
    mutationFn: ({ entityType, id }: { entityType: string; id: string }) =>
      trashApi.restore(entityType, id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['trash'] })
      toast.success('Restored successfully')
    },
    onError: () => toast.error('Failed to restore'),
  })

  const deleteMutation = useMutation({
    mutationFn: ({ entityType, id }: { entityType: string; id: string }) =>
      trashApi.permanentDelete(entityType, id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['trash'] })
      toast.success('Permanently deleted')
    },
    onError: () => toast.error('Failed to delete'),
  })

  return { query, restoreMutation, deleteMutation }
}

export function useTrashChildren(entityType: string, id: string, enabled: boolean) {
  return useQuery({
    queryKey: ['trash', entityType, id, 'children'],
    queryFn: () => trashApi.getChildren(entityType, id),
    enabled,
  })
}
