import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import type { PortfolioAssetRole } from '@agencyos/types'
import { extractErrorMessage } from '@/shared/lib/api'
import {
  deletePortfolioAsset,
  reorderPortfolioGallery,
  rotatePortfolioShareToken,
  updatePortfolioAssetAlt,
  updatePortfolioCaseStudy,
  uploadPortfolioAsset,
  type PortfolioCaseStudyWriteInput,
} from '../api/portfolio-api'
import { portfolioKeys } from './use-portfolio'

function fail(fallback: string) {
  return (error: unknown) => toast.error(extractErrorMessage(error, fallback))
}

export function useCaseStudyActions(id: string) {
  const queryClient = useQueryClient()
  const refresh = async () => queryClient.invalidateQueries({ queryKey: portfolioKeys.all })
  const save = useMutation({
    mutationFn: (input: PortfolioCaseStudyWriteInput & { expectedUpdatedAt: string }) =>
      updatePortfolioCaseStudy(id, input),
    onSuccess: async () => {
      toast.success('Case study saved')
      await refresh()
    },
    onError: fail('Could not save case study'),
  })
  const upload = useMutation({
    mutationFn: ({
      role,
      file,
      altText,
    }: {
      role: PortfolioAssetRole
      file: File
      altText: string
    }) => uploadPortfolioAsset(id, role, file, altText),
    onSuccess: refresh,
    onError: fail('Could not upload image'),
  })
  const updateAlt = useMutation({
    mutationFn: ({ assetId, altText }: { assetId: string; altText: string }) =>
      updatePortfolioAssetAlt(id, assetId, altText),
    onSuccess: async () => {
      toast.success('Alt text saved')
      await refresh()
    },
    onError: fail('Could not save alt text'),
  })
  const remove = useMutation({
    mutationFn: (assetId: string) => deletePortfolioAsset(id, assetId),
    onSuccess: refresh,
    onError: fail('Could not delete image'),
  })
  const reorder = useMutation({
    mutationFn: (assetIds: string[]) => reorderPortfolioGallery(id, assetIds),
    onSuccess: refresh,
    onError: fail('Could not reorder gallery'),
  })
  const rotateToken = useMutation({
    mutationFn: () => rotatePortfolioShareToken(id),
    onSuccess: async () => {
      toast.success('New private link generated')
      await refresh()
    },
    onError: fail('Could not regenerate link'),
  })
  return { save, upload, updateAlt, remove, reorder, rotateToken }
}
