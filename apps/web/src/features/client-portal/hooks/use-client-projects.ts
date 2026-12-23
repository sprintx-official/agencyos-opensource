import { useQuery } from '@tanstack/react-query'
import { api } from '@/shared/lib/api'

interface ClientProjectOption {
  id: string
  name: string
}

export function useClientProjects() {
  return useQuery({
    queryKey: ['client-projects'],
    queryFn: async () => {
      const res = await api.get('/projects')
      const data = res.data.data
      if (!Array.isArray(data)) {
        throw new Error('Malformed /projects response')
      }
      return data as ClientProjectOption[]
    },
    staleTime: 60_000,
  })
}
