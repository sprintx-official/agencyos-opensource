import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { extractErrorMessage } from '@/shared/lib/api'
import {
  archivePortfolio,
  createPortfolio,
  getPortfolio,
  listPortfolio,
  listPortfolioRelations,
  listPortfolioTerms,
  markCaseStudyCurrent,
  publishPortfolio,
  reorderPortfolio,
  setPortfolioFeatured,
  updatePortfolio,
  uploadPortfolioAsset,
  type PortfolioListFilters,
  type PortfolioWriteInput,
} from '../api/portfolio-api'
import type { PortfolioAssetRole, PortfolioEntryDetail } from '@agencyos/types'

export const portfolioKeys = {
  all: ['portfolio'] as const,
  list: (filters: object) => ['portfolio', 'list', filters] as const,
  detail: (id: string) => ['portfolio', 'detail', id] as const,
}

function portfolioError(error: unknown, fallback: string) {
  toast.error(extractErrorMessage(error, fallback))
}

export function usePortfolioList(filters: PortfolioListFilters) {
  return useQuery({ queryKey: portfolioKeys.list(filters), queryFn: () => listPortfolio(filters) })
}

export function usePortfolioDetail(id: string) {
  return useQuery({
    queryKey: portfolioKeys.detail(id),
    queryFn: () => getPortfolio(id),
    enabled: id !== 'new',
  })
}

export function usePortfolioMetadata() {
  const terms = useQuery({ queryKey: ['portfolio', 'terms'], queryFn: listPortfolioTerms })
  const relations = useQuery({
    queryKey: ['portfolio', 'relations'],
    queryFn: listPortfolioRelations,
  })
  return { terms, relations }
}

export function usePortfolioActions() {
  const queryClient = useQueryClient()
  const refresh = async () => queryClient.invalidateQueries({ queryKey: portfolioKeys.all })
  const create = useMutation({
    mutationFn: createPortfolio,
    onSuccess: refresh,
    onError: (error) => portfolioError(error, 'Could not save portfolio entry'),
  })
  const update = useMutation({
    mutationFn: ({
      id,
      input,
    }: {
      id: string
      input: PortfolioWriteInput & { expectedUpdatedAt: string }
    }) => updatePortfolio(id, input),
    onSuccess: refresh,
    onError: (error) => portfolioError(error, 'Could not save portfolio entry'),
  })
  const publish = useMutation({
    mutationFn: publishPortfolio,
    onSuccess: refresh,
    onError: (error) => portfolioError(error, 'Could not publish portfolio entry'),
  })
  const archive = useMutation({
    mutationFn: archivePortfolio,
    onSuccess: refresh,
    onError: (error) => portfolioError(error, 'Could not archive portfolio entry'),
  })
  const upload = useMutation({
    mutationFn: ({
      id,
      role,
      file,
      altText,
    }: {
      id: string
      role: PortfolioAssetRole
      file: File
      altText: string
    }) => uploadPortfolioAsset(id, role, file, altText),
    onSuccess: refresh,
    onError: (error) => portfolioError(error, 'Could not upload file'),
  })
  return { create, update, publish, archive, upload }
}

export function usePortfolioListActions(filters: PortfolioListFilters) {
  const queryClient = useQueryClient()
  const listKey = portfolioKeys.list(filters)
  const refresh = async () => queryClient.invalidateQueries({ queryKey: portfolioKeys.all })
  const reorder = useMutation({
    mutationFn: (entries: PortfolioEntryDetail[]) => reorderPortfolio(entries.map(({ id }) => id)),
    onMutate: async (entries) => {
      await queryClient.cancelQueries({ queryKey: listKey })
      const previous = queryClient.getQueryData<PortfolioEntryDetail[]>(listKey)
      queryClient.setQueryData(
        listKey,
        entries.map((entry, displayOrder) => ({ ...entry, displayOrder })),
      )
      return { previous }
    },
    onError: (error, _entries, context) => {
      queryClient.setQueryData(listKey, context?.previous)
      portfolioError(error, 'Could not reorder portfolio')
    },
    onSettled: refresh,
  })
  const feature = useMutation({
    mutationFn: ({ entry, featured }: { entry: PortfolioEntryDetail; featured: boolean }) =>
      setPortfolioFeatured(entry, featured),
    onSuccess: (entry) =>
      toast.success(entry.featured ? 'Featured on website' : 'Removed from featured'),
    onError: (error) => portfolioError(error, 'Could not update featured'),
    onSettled: refresh,
  })
  const markCurrent = useMutation({
    mutationFn: markCaseStudyCurrent,
    onSuccess: () => toast.success('Case study marked current'),
    onError: (error) => portfolioError(error, 'Could not update case study'),
    onSettled: refresh,
  })
  return { reorder, feature, markCurrent }
}
