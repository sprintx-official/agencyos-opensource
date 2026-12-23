import { toast } from 'sonner'
import { api } from '@/shared/lib/api'

export async function copyImageToClipboard(fileId: string): Promise<void> {
  if (!navigator.clipboard?.write || typeof ClipboardItem === 'undefined') {
    throw new Error('Image clipboard is unavailable')
  }

  const image = api
    .get<Blob>(`/files/${fileId}/content`, { responseType: 'blob' })
    .then(({ data }) => (data.type === 'image/png' ? data : convertImageToPng(data)))

  await navigator.clipboard.write([new ClipboardItem({ 'image/png': image })])
}

export async function convertImageToPng(source: Blob): Promise<Blob> {
  const objectUrl = URL.createObjectURL(source)

  try {
    const image = new Image()
    image.src = objectUrl
    await image.decode()

    const canvas = document.createElement('canvas')
    canvas.width = image.naturalWidth
    canvas.height = image.naturalHeight
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Could not prepare image')

    context.drawImage(image, 0, 0)

    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob)
        else reject(new Error('Could not prepare image'))
      }, 'image/png')
    })
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

export async function copyImageWithFeedback(
  fileId: string,
  copy: (imageFileId: string) => Promise<void> = copyImageToClipboard,
  success: (message: string) => void = toast.success,
  error: (message: string) => void = toast.error,
): Promise<boolean> {
  try {
    await copy(fileId)
    success('Image copied to clipboard')
    return true
  } catch {
    error('Could not copy image')
    return false
  }
}
