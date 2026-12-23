import { FileIcon as SharedFileIcon } from '@/shared/components/file-icon'

export function DeliveryFileIcon({ mimeType, fileName }: { mimeType: string; fileName: string }) {
  if (!mimeType.startsWith('image/'))
    return <SharedFileIcon fileName={fileName} mimeType={mimeType} className="size-6 shrink-0" />
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="text-muted shrink-0"
    >
      <>
        <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
        <circle cx="8.5" cy="8.5" r="1.5" />
        <polyline points="21 15 16 10 5 21" />
      </>
    </svg>
  )
}
