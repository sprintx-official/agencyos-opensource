import { useQuery } from '@tanstack/react-query'
import { api } from '@/shared/lib/api'

interface SubcategoryGroup {
  category: string
  subcategories: string[]
}

export function useSubcategoryGroups() {
  return useQuery<SubcategoryGroup[]>({
    queryKey: ['opportunities-subcategory-groups'],
    queryFn: async () => {
      const res = await api.get<{ data: SubcategoryGroup[] }>('/opportunities/subcategories')
      return res.data.data
    },
    staleTime: 5 * 60 * 1000,
  })
}
