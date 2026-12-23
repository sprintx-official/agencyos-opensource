import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import type { AxiosError } from 'axios'
import { api } from '@/shared/lib/api'
import type { TeamInfo } from '@agencyos/types'

interface TeamFormValues {
  name: string
  teamLeadId: string
  memberIds: string[]
}

type ApiError = AxiosError<{ error?: { message?: string } }>

export function useTeamMutations() {
  const queryClient = useQueryClient()
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['teams'] })

  const createTeam = useMutation({
    mutationFn: async (values: TeamFormValues) => {
      const res = await api.post('/teams', values)
      return res.data.data as TeamInfo
    },
    onSuccess: () => {
      invalidate()
      toast.success('Team created')
    },
    onError: (err: ApiError) =>
      toast.error(err.response?.data?.error?.message || 'Failed to create team'),
  })

  const updateTeam = useMutation({
    mutationFn: async ({ id, values }: { id: string; values: TeamFormValues }) => {
      const res = await api.put(`/teams/${id}`, values)
      return res.data.data as TeamInfo
    },
    onSuccess: () => {
      invalidate()
      toast.success('Team updated')
    },
    onError: (err: ApiError) =>
      toast.error(err.response?.data?.error?.message || 'Failed to update team'),
  })

  const deleteTeam = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/teams/${id}`)
    },
    onSuccess: () => {
      invalidate()
      toast.success('Team deleted')
    },
    onError: (err: ApiError) =>
      toast.error(err.response?.data?.error?.message || 'Failed to delete team'),
  })

  return { createTeam, updateTeam, deleteTeam }
}
