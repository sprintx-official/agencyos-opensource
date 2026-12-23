import { toast } from 'sonner'
import { extractErrorMessage } from '@/shared/lib/api'

export function createUploadProgressToast(fileName: string) {
  const id = toast.loading(`Uploading ${fileName}… 0%`)
  return {
    onProgress(percent: number) {
      toast.loading(`Uploading ${fileName}… ${percent}%`, { id })
    },
    success(message: string) {
      toast.success(message, { id })
    },
    error(err: unknown, fallback: string) {
      toast.error(extractErrorMessage(err, fallback), { id })
    },
  }
}
