import { cn } from '@/shared/lib/utils'

const iconColor: Record<string, string> = {
  DOCUMENT: 'text-blue-500',
  IMAGE: 'text-green-500',
  SPREADSHEET: 'text-emerald-500',
  DESIGN: 'text-purple-500',
  TRANSCRIPT: 'text-amber-500',
  VIDEO: 'text-red-500',
  OTHER: 'text-gray-400',
}

export function FileIcon({
  fileType = 'OTHER',
  fileName = '',
  mimeType = '',
  className = 'size-8',
}: {
  fileType?: string
  fileName?: string
  mimeType?: string
  className?: string
}) {
  const mime = mimeType.toLowerCase().split(';')[0].trim()
  const isPdf = mime === 'application/pdf' || fileName.toLowerCase().endsWith('.pdf')
  const archiveTypes: Record<string, string> = {
    'application/zip': 'ZIP',
    'application/x-zip-compressed': 'ZIP',
    'application/vnd.rar': 'RAR',
    'application/x-rar-compressed': 'RAR',
    'application/x-7z-compressed': '7Z',
    'application/x-tar': 'TAR',
    'application/gzip': 'GZ',
    'application/x-gzip': 'GZ',
    'application/x-bzip2': 'BZ2',
    'application/x-xz': 'XZ',
  }
  const archiveExtension = fileName.match(/\.(zip|rar|7z|tar|gz|tgz|bz2|xz)$/i)?.[1]
  const archiveLabel = archiveExtension?.toUpperCase() ?? archiveTypes[mime]
  const isDocument =
    fileType === 'DOCUMENT' ||
    /\.(docx?|docm|dotx?|dotm|odt|rtf)$/i.test(fileName) ||
    mime === 'application/msword' ||
    mime.includes('wordprocessingml') ||
    mime.includes('ms-word') ||
    mime === 'application/vnd.oasis.opendocument.text' ||
    mime === 'application/rtf' ||
    mime === 'text/rtf'
  if (isPdf || archiveLabel || isDocument) {
    return (
      <svg
        data-file-icon={isPdf ? 'pdf' : archiveLabel ? 'archive' : 'doc'}
        aria-hidden="true"
        className={cn(
          className,
          'shrink-0',
          isPdf ? 'text-red-500' : archiveLabel ? 'text-amber-500' : 'text-blue-500',
        )}
        viewBox="0 0 24 24"
        fill="none"
      >
        <path
          d="M6 13V4a2 2 0 0 1 2-2h7l4 4v7M15 2v4h4"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <rect x="3" y="12" width="20" height="11" rx="2.5" fill="currentColor" />
        <text
          x="13"
          y="19.8"
          textAnchor="middle"
          fill="white"
          fontFamily="Arial, sans-serif"
          fontSize="7.8"
          fontWeight="700"
          letterSpacing=".3"
        >
          {isPdf ? 'PDF' : archiveLabel || 'DOC'}
        </text>
      </svg>
    )
  }
  return (
    <svg
      aria-hidden="true"
      className={cn(className, iconColor[fileType] || iconColor.OTHER)}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      viewBox="0 0 24 24"
    >
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6Z" />
      <polyline points="14 2 14 8 20 8" />
    </svg>
  )
}
