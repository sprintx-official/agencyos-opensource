import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { docsApi } from '../api/docs-api'

export function useDocImport() {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: docsApi.importDocs,
    onSuccess: (result) => {
      qc.invalidateQueries({ queryKey: ['docs'] })
      const parts = [
        `Imported ${result.createdDocIds.length} doc${result.createdDocIds.length === 1 ? '' : 's'}`,
      ]
      if (result.imageCount > 0)
        parts.push(`${result.imageCount} image${result.imageCount === 1 ? '' : 's'}`)
      if (result.skipped.length > 0) parts.push(`${result.skipped.length} skipped`)
      toast.success(parts.join(', '))
      if (result.warnings.length > 0) {
        toast.warning(result.warnings.join(' · '), { duration: 8000 })
      }
    },
    onError: (err: Error & { response?: { data?: { error?: { message?: string } } } }) => {
      toast.error(err.response?.data?.error?.message ?? 'Import failed')
    },
  })
}
