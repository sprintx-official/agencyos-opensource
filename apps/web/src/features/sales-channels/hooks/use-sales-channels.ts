import { useAllUsers } from '@/shared/hooks/use-all-users'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import type { ChannelAnalytics, SalesChannel } from '@agencyos/types'
import { api } from '@/shared/lib/api'
import { getAnalyticsParams, type AnalyticsDateRange } from '../sales-channel-analytics'
import type { UserInfo } from '../types'

export interface AnalyticsSummary {
  totalImpressions: number
  totalClicks: number
  totalConversions: number
  totalSpend: number
  days: number
}

export interface EntriesResponse {
  data: ChannelAnalytics[]
  pagination: { page: number; limit: number; total: number; totalPages: number }
}

export function useSalesChannelList(filters: { type: string; platform: string; status: string }) {
  return useQuery<SalesChannel[]>({
    queryKey: ['sales-channels', filters],
    queryFn: async () => {
      const params: Record<string, string> = {}
      if (filters.type !== 'ALL') params.type = filters.type
      if (filters.platform !== 'ALL') params.platform = filters.platform
      if (filters.status !== 'ALL') params.status = filters.status
      const res = await api.get('/sales-channels', { params })
      return res.data.data
    },
  })
}

export function useChannelOwnerOptions() {
  return useAllUsers<UserInfo>()
}

export function useSalesChannel(id: string | undefined) {
  return useQuery<SalesChannel>({
    queryKey: ['sales-channel', id],
    queryFn: async () => {
      const res = await api.get(`/sales-channels/${id}`)
      return res.data.data
    },
    enabled: !!id,
  })
}

function analyticsRequest(range: AnalyticsDateRange) {
  const params = getAnalyticsParams(range)
  return Object.keys(params).length > 0 ? { params } : undefined
}

export function useChannelAnalyticsSummary(id: string | undefined, range: AnalyticsDateRange) {
  return useQuery<AnalyticsSummary>({
    queryKey: ['channel-analytics-summary', id, range.preset, range.startDate, range.endDate],
    queryFn: async () => {
      const res = await api.get(`/sales-channels/${id}/analytics/summary`, analyticsRequest(range))
      return res.data.data
    },
    enabled: !!id,
  })
}

export function useChannelAnalytics(id: string | undefined, range: AnalyticsDateRange) {
  return useQuery<ChannelAnalytics[]>({
    queryKey: ['channel-analytics', id, range.preset, range.startDate, range.endDate],
    queryFn: async () => {
      const res = await api.get(`/sales-channels/${id}/analytics`, analyticsRequest(range))
      return res.data.data
    },
    enabled: !!id,
  })
}

export function useChannelAnalyticsEntries(
  channelId: string,
  range: AnalyticsDateRange,
  page: number,
  pageSize: number,
) {
  return useQuery<EntriesResponse>({
    queryKey: [
      'channel-analytics-entries',
      channelId,
      range.preset,
      range.startDate,
      range.endDate,
      page,
    ],
    queryFn: async () => {
      const response = await api.get(`/sales-channels/${channelId}/analytics/entries`, {
        params: { ...getAnalyticsParams(range), page, limit: pageSize },
      })
      return response.data
    },
    placeholderData: keepPreviousData,
    enabled: !!channelId,
  })
}

function useInvalidateChannelAnalytics(channelId: string) {
  const queryClient = useQueryClient()
  return () => {
    queryClient.invalidateQueries({ queryKey: ['channel-analytics-entries', channelId] })
    queryClient.invalidateQueries({ queryKey: ['channel-analytics', channelId] })
    queryClient.invalidateQueries({ queryKey: ['channel-analytics-summary', channelId] })
    queryClient.invalidateQueries({ queryKey: ['sales-channel', channelId] })
  }
}

export function useUpdateAnalyticsEntry(channelId: string) {
  const invalidate = useInvalidateChannelAnalytics(channelId)
  return useMutation({
    mutationFn: async ({
      analyticsId,
      update,
    }: {
      analyticsId: string
      update: Record<string, unknown>
    }) => {
      const response = await api.patch(
        `/sales-channels/${channelId}/analytics/${analyticsId}`,
        update,
      )
      return response.data.data
    },
    onSuccess: invalidate,
    onError: () => toast.error('Failed to update analytics entry'),
  })
}

export function useCreateAnalyticsEntry(channelId: string, onCreated: () => void) {
  const invalidate = useInvalidateChannelAnalytics(channelId)
  return useMutation({
    mutationFn: async (payload: Record<string, unknown>) => {
      const response = await api.post('/sales-channels/analytics', payload)
      return response.data.data
    },
    onSuccess: () => {
      toast.success('Analytics entry saved')
      invalidate()
      onCreated()
    },
    onError: () => toast.error('Failed to save analytics entry'),
  })
}

export function useCreateSalesChannel(onDone: () => void) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (data: Record<string, unknown>) => {
      const res = await api.post('/sales-channels', data)
      return res.data.data
    },
    onSuccess: () => {
      toast.success('Sales channel created')
      queryClient.invalidateQueries({ queryKey: ['sales-channels'] })
      onDone()
    },
    onError: () => toast.error('Failed to create sales channel'),
  })
}

export function useUpdateSalesChannel(channelId: string, onDone: () => void) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: Record<string, string>) => {
      const res = await api.put(`/sales-channels/${channelId}`, payload)
      return res.data.data
    },
    onSuccess: () => {
      toast.success('Channel updated')
      queryClient.invalidateQueries({ queryKey: ['sales-channel', channelId] })
      queryClient.invalidateQueries({ queryKey: ['sales-channels'] })
      onDone()
    },
    onError: () => toast.error('Failed to update channel'),
  })
}
