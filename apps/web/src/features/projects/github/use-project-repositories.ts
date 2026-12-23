import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { GitHubRepositoryOption, ProjectRepositoryView } from '@agencyos/types'
import { toast } from 'sonner'
import { api, extractErrorMessage } from '@/shared/lib/api'

export function useProjectRepositories(projectId: string, enabled = true) {
  return useQuery({
    queryKey: ['project-repositories', projectId],
    queryFn: async () => {
      const response = await api.get(`/projects/${projectId}/repositories`)
      // null means this server has no GitHub integration.
      if (response.data.meta?.enabled === false) return null
      return response.data.data as ProjectRepositoryView[]
    },
    enabled,
  })
}

export function useAvailableRepositories(open: boolean, query: string) {
  const result = useInfiniteQuery({
    queryKey: ['github-repositories', query],
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam }) => {
      const response = await api.get('/github/repositories', {
        params: { query: query || undefined, cursor: pageParam ?? undefined, limit: 100 },
      })
      return {
        repositories: response.data.data as GitHubRepositoryOption[],
        nextCursor: (response.data.pagination?.nextCursor as string | null) ?? null,
      }
    },
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled: open,
  })
  return {
    ...result,
    data: result.data?.pages.flatMap((page) => page.repositories),
  }
}

export function useMappedRepositoryBranches(
  projectId: string,
  mappingId: string,
  open: boolean,
  query: string,
) {
  return useQuery({
    queryKey: ['project-repository-branches', projectId, mappingId, query],
    queryFn: async () => {
      const response = await api.get(`/projects/${projectId}/repositories/${mappingId}/branches`, {
        params: { query: query || undefined },
      })
      return response.data.data as string[]
    },
    enabled: open,
  })
}

export function useProjectRepositoryMutations(projectId: string) {
  const queryClient = useQueryClient()
  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: ['project-repositories', projectId] })
  const error = (value: unknown) =>
    toast.error(extractErrorMessage(value, 'GitHub repository action failed'))

  const create = useMutation({
    mutationFn: (input: {
      installationId: string
      repositoryId: string
      configuredBranch: string
    }) => api.post(`/projects/${projectId}/repositories`, input),
    onSuccess: () => {
      void refresh()
      toast.success('Repository added')
    },
    onError: error,
  })
  const updateBranch = useMutation({
    mutationFn: ({
      mappingId,
      configuredBranch,
    }: {
      mappingId: string
      configuredBranch: string
    }) => api.patch(`/projects/${projectId}/repositories/${mappingId}`, { configuredBranch }),
    onSuccess: () => {
      void refresh()
      toast.success('Default branch updated')
    },
    onError: error,
  })
  const remove = useMutation({
    mutationFn: (mappingId: string) =>
      api.delete(`/projects/${projectId}/repositories/${mappingId}`),
    onSuccess: () => {
      void refresh()
      toast.success('Repository removed')
    },
    onError: error,
  })
  const test = useMutation({
    mutationFn: (mappingId: string) =>
      api.post(`/projects/${projectId}/repositories/${mappingId}/test`),
    onSuccess: () => {
      void refresh()
      toast.success('GitHub access verified')
    },
    onError: error,
  })
  return { create, updateBranch, remove, test }
}
