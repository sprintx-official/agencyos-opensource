import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/shared/lib/api'
import { Popover } from '@/shared/components/popover'
import { useDebounce } from '@/shared/hooks/use-debounce'

export interface GifResult {
  id: string
  title: string
  preview: { url: string; width: number; height: number }
  full: { url: string; width: number; height: number }
}

function GifPickerPanel({ onSelect }: { onSelect: (gif: GifResult) => void }) {
  const [query, setQuery] = useState('')
  const debouncedQuery = useDebounce(query.trim(), 300)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  const { data: gifs = [], isLoading } = useQuery<GifResult[]>({
    queryKey: ['gifs', debouncedQuery],
    queryFn: async () => {
      const path = debouncedQuery
        ? `/gifs/search?q=${encodeURIComponent(debouncedQuery)}`
        : '/gifs/trending'
      const res = await api.get<{ data: GifResult[] }>(path)
      return res.data.data ?? []
    },
    staleTime: 60_000,
  })

  return (
    <div className="flex flex-col overflow-hidden rounded-lg border border-border bg-white shadow-xl w-[min(360px,calc(100vw-16px))] h-[min(480px,calc(100vh-120px))]">
      <div className="p-2 border-b border-border">
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search Giphy..."
          className="w-full px-3 py-1.5 text-[13px] border border-border rounded-md outline-none focus:border-ink/30"
        />
      </div>
      <div className="flex-1 overflow-y-auto p-2">
        {isLoading ? (
          <div className="grid grid-cols-2 gap-2">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="aspect-square bg-surface rounded animate-pulse" />
            ))}
          </div>
        ) : gifs.length === 0 ? (
          <div className="flex items-center justify-center h-full text-[12px] text-muted">
            {debouncedQuery ? `No results for "${debouncedQuery}"` : 'No GIFs available'}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            {gifs.map((gif) => (
              <button
                key={gif.id}
                type="button"
                onClick={() => onSelect(gif)}
                className="relative rounded overflow-hidden bg-surface hover:ring-2 hover:ring-ink/30 transition-all focus:outline-none focus:ring-2 focus:ring-ink/50"
              >
                <img
                  src={gif.preview.url}
                  alt={gif.title}
                  loading="lazy"
                  className="w-full h-auto block"
                />
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="px-2 py-1 border-t border-border text-[10px] text-muted text-center">
        Powered by GIPHY
      </div>
    </div>
  )
}

interface GifPickerPopoverProps {
  trigger: ReactNode
  onSelect: (gif: GifResult) => void
}

export function GifPickerPopover({ trigger, onSelect }: GifPickerPopoverProps) {
  const [open, setOpen] = useState(false)
  const triggerRef = useRef<HTMLDivElement>(null)

  return (
    <>
      <div ref={triggerRef} onClick={() => setOpen((o) => !o)} className="inline-flex">
        {trigger}
      </div>
      <Popover
        anchorRef={triggerRef}
        open={open}
        onClose={() => setOpen(false)}
        side="top"
        align="start"
        offset={8}
      >
        <GifPickerPanel
          onSelect={(gif) => {
            onSelect(gif)
            setOpen(false)
          }}
        />
      </Popover>
    </>
  )
}
