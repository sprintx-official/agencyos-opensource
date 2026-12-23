import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/shared/lib/api'
import type {
  AssetCondition,
  AssetDetailDTO,
  AssetDTO,
  AssetServiceState,
  AssetStatus,
  AssetType,
} from './types'

export { useActiveUsers } from '@/shared/hooks/use-active-users'

const AS = ['assets'] as const
export const ASSET_QUERY_KEY = AS

interface AssetsListFilter {
  retired?: boolean
  status?: AssetStatus
  type?: AssetType
  assigneeId?: string
  q?: string
}

export function useAssetsList(filter: AssetsListFilter) {
  const params = new URLSearchParams()
  if (filter.retired) params.set('retired', 'true')
  if (filter.status) params.set('status', filter.status)
  if (filter.type) params.set('type', filter.type)
  if (filter.assigneeId) params.set('assigneeId', filter.assigneeId)
  if (filter.q) params.set('q', filter.q)
  const qs = params.toString()
  return useQuery<AssetDTO[]>({
    queryKey: [...AS, 'list', qs],
    queryFn: async () => (await api.get(`/assets${qs ? `?${qs}` : ''}`)).data.data,
    staleTime: 15_000,
  })
}

export function useAsset(id: string | undefined) {
  return useQuery<AssetDetailDTO>({
    queryKey: [...AS, 'detail', id],
    queryFn: async () => (await api.get(`/assets/${id}`)).data.data,
    enabled: !!id,
    staleTime: 10_000,
  })
}

interface CreateAssetBody {
  name: string
  type: AssetType
  serial?: string
  purchaseDate?: string
  condition?: AssetCondition
  specifications?: string
  notes?: string
}

export function useCreateAsset() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (body: CreateAssetBody) =>
      (await api.post('/assets', body)).data.data as AssetDetailDTO,
    onSuccess: () => qc.invalidateQueries({ queryKey: AS }),
  })
}

type UpdateAssetBody = Partial<CreateAssetBody>

export function useUpdateAsset() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (vars: { id: string; body: UpdateAssetBody }) =>
      (await api.patch(`/assets/${vars.id}`, vars.body)).data.data as AssetDetailDTO,
    onSuccess: () => qc.invalidateQueries({ queryKey: AS }),
  })
}

export function useAssignAsset() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (vars: { id: string; userId: string; note?: string }) =>
      (await api.post(`/assets/${vars.id}/assign`, { userId: vars.userId, note: vars.note })).data
        .data as AssetDetailDTO,
    onSuccess: () => qc.invalidateQueries({ queryKey: AS }),
  })
}

export function useReturnAsset() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (vars: { id: string; condition?: AssetCondition; note?: string }) =>
      (await api.post(`/assets/${vars.id}/return`, { condition: vars.condition, note: vars.note }))
        .data.data as AssetDetailDTO,
    onSuccess: () => qc.invalidateQueries({ queryKey: AS }),
  })
}

export function useSetServiceState() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (vars: { id: string; state: AssetServiceState }) =>
      (await api.post(`/assets/${vars.id}/service-state`, { state: vars.state })).data
        .data as AssetDetailDTO,
    onSuccess: () => qc.invalidateQueries({ queryKey: AS }),
  })
}

export function useDeleteAsset() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => (await api.delete(`/assets/${id}`)).data.data,
    onSuccess: () => qc.invalidateQueries({ queryKey: AS }),
  })
}

export async function uploadAssetImagesRequest(id: string, files: File[]) {
  const form = new FormData()
  files.forEach((file) => form.append('images', file))
  return (await api.post(`/assets/${id}/images`, form)).data.data as AssetDetailDTO
}

export async function deleteAssetImageRequest(id: string, imageId: string) {
  return (await api.delete(`/assets/${id}/images/${imageId}`)).data.data as {
    imageId: string
  }
}
