interface LinkPreviewData {
  url: string
  title: string
  description: string
  image?: string
  siteName?: string
}

interface MessageLinkPreviewProps {
  preview: LinkPreviewData
}

export function MessageLinkPreview({ preview }: MessageLinkPreviewProps) {
  return (
    <a
      href={preview.url}
      target="_blank"
      rel="noopener noreferrer"
      className="block mt-2 border border-border rounded-lg overflow-hidden hover:bg-surface/50 transition-colors max-w-sm"
    >
      {preview.image && (
        <img
          src={preview.image}
          alt=""
          className="w-full h-32 object-cover"
          onError={(e) => {
            ;(e.target as HTMLImageElement).style.display = 'none'
          }}
        />
      )}
      <div className="px-3 py-2.5">
        {preview.siteName && (
          <p className="text-[10px] text-muted uppercase tracking-wider mb-0.5">
            {preview.siteName}
          </p>
        )}
        <p className="text-xs font-semibold text-ink line-clamp-1">{preview.title}</p>
        {preview.description && (
          <p className="text-[11px] text-muted line-clamp-2 mt-0.5 leading-relaxed">
            {preview.description}
          </p>
        )}
      </div>
    </a>
  )
}
