import { useEffect, useRef, useState } from 'react'
import Image from '@tiptap/extension-image'
import { ReactNodeViewRenderer, NodeViewWrapper, type NodeViewProps } from '@tiptap/react'
import { api } from '@/shared/lib/api'
import {
  deletePresignedRequest,
  getPresignedRequest,
  getPresignedUrl,
  peekPresignedUrl,
  setPresignedRequest,
  setPresignedUrl,
} from './doc-image-cache'

// Presigned preview URLs last 1 hour; cache slightly under that.
const PRESIGNED_TTL_MS = 50 * 60 * 1000
const PRESIGNED_CACHE_MAX = 500

const MIN_IMAGE_WIDTH_PX = 80
// Marks a still-uploading image; the node view must not fetch a preview for it.
export const PENDING_ATTACHMENT_PREFIX = '__pending_'

async function fetchPresignedUrl(attachmentId: string): Promise<string> {
  const cached = getPresignedUrl(attachmentId)
  if (cached) return cached

  const existing = getPresignedRequest(attachmentId)
  if (existing) return existing

  const promise = api
    .get<{ data: { previewUrl: string } }>(`/files/${attachmentId}/preview`)
    .then((r) => {
      const url = r.data.data.previewUrl
      setPresignedUrl(attachmentId, url, Date.now() + PRESIGNED_TTL_MS, PRESIGNED_CACHE_MAX)
      return url
    })
    .finally(() => deletePresignedRequest(attachmentId))

  setPresignedRequest(attachmentId, promise)
  return promise
}

function DocImageView({ node, updateAttributes, selected, editor }: NodeViewProps) {
  const attachmentId = node.attrs.attachmentId as string | null
  const fallbackSrc = node.attrs.src as string | null
  const alt = (node.attrs.alt as string | null) ?? ''
  const storedWidth = node.attrs.width as string | null
  const isPending = !!attachmentId && attachmentId.startsWith(PENDING_ATTACHMENT_PREFIX)

  // An existing src (public doc page) avoids the auth-only preview endpoint.
  const initial = fallbackSrc ?? (attachmentId ? peekPresignedUrl(attachmentId) : null)
  const [url, setUrl] = useState<string | null>(initial)
  const [errored, setErrored] = useState(false)
  const [liveWidth, setLiveWidth] = useState<string | null>(null)

  const containerRef = useRef<HTMLDivElement>(null)
  const isEditable = editor?.isEditable ?? false

  useEffect(() => {
    if (fallbackSrc) {
      setUrl(fallbackSrc)
      setErrored(false)
      return
    }
    if (!attachmentId || isPending) {
      setUrl(null)
      setErrored(false)
      return
    }
    let cancelled = false
    setErrored(false)
    fetchPresignedUrl(attachmentId)
      .then((u) => {
        if (!cancelled) setUrl(u)
      })
      .catch(() => {
        if (!cancelled) setErrored(true)
      })
    return () => {
      cancelled = true
    }
  }, [attachmentId, fallbackSrc, isPending])

  function startResize(e: React.PointerEvent<HTMLDivElement>, side: 'left' | 'right') {
    if (!isEditable) return
    e.preventDefault()
    e.stopPropagation()

    const handle = e.currentTarget
    const pointerId = e.pointerId
    handle.setPointerCapture?.(pointerId)

    const startX = e.clientX
    const startWidth = containerRef.current?.getBoundingClientRect().width ?? 0
    const parentWidth =
      containerRef.current?.parentElement?.getBoundingClientRect().width ?? startWidth

    function commit(persist: boolean) {
      handle.releasePointerCapture?.(pointerId)
      document.removeEventListener('pointermove', onMove)
      document.removeEventListener('pointerup', onUp)
      document.removeEventListener('pointercancel', onCancel)
      document.removeEventListener('keydown', onKey)
      setLiveWidth((current) => {
        if (persist && current) updateAttributes({ width: current })
        return null
      })
    }
    function onMove(ev: PointerEvent) {
      const dx = ev.clientX - startX
      const next = side === 'right' ? startWidth + dx : startWidth - dx
      const clamped = Math.max(MIN_IMAGE_WIDTH_PX, Math.min(parentWidth, next))
      setLiveWidth(`${Math.round(clamped)}px`)
    }
    function onUp() {
      commit(true)
    }
    function onCancel() {
      commit(false)
    }
    function onKey(ev: KeyboardEvent) {
      if (ev.key === 'Escape') commit(false)
    }
    document.addEventListener('pointermove', onMove)
    document.addEventListener('pointerup', onUp)
    document.addEventListener('pointercancel', onCancel)
    document.addEventListener('keydown', onKey)
  }

  const widthStyle = liveWidth ?? storedWidth ?? undefined
  const showHandles = selected && isEditable && !errored && url && !isPending

  return (
    <NodeViewWrapper as="div" className="my-2 leading-none" data-doc-image="" data-drag-handle="">
      {errored ? (
        <div className="rounded-md border border-border bg-warm px-3 py-2 text-xs text-muted inline-block">
          Image unavailable
        </div>
      ) : url ? (
        // Width lives on the wrapper (selection ring + resize handles); the <img> fills it.
        <div
          ref={containerRef}
          className={`relative inline-block max-w-full rounded-md transition-shadow ${
            selected ? 'ring-2 ring-blue-400 ring-offset-1' : ''
          } ${isPending ? 'opacity-70' : ''}`}
          style={widthStyle ? { width: widthStyle } : undefined}
        >
          <img
            src={url}
            alt={alt}
            className="block w-full h-auto rounded-md select-none"
            draggable={false}
          />
          {showHandles && (
            <>
              <div
                role="presentation"
                onPointerDown={(e) => startResize(e, 'left')}
                className="absolute top-1/2 left-0 -translate-x-1/2 -translate-y-1/2 w-1.5 h-10 bg-blue-500 rounded-full cursor-ew-resize shadow"
              />
              <div
                role="presentation"
                onPointerDown={(e) => startResize(e, 'right')}
                className="absolute top-1/2 right-0 translate-x-1/2 -translate-y-1/2 w-1.5 h-10 bg-blue-500 rounded-full cursor-ew-resize shadow"
              />
            </>
          )}
        </div>
      ) : (
        <div className="rounded-md border border-border bg-warm w-full max-w-md h-32 flex items-center justify-center">
          <span className="text-xs text-muted">
            {isPending ? 'Uploading image…' : 'Loading image…'}
          </span>
        </div>
      )}
    </NodeViewWrapper>
  )
}

export const DocImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      attachmentId: {
        default: null,
        parseHTML: (el) => (el as HTMLElement).getAttribute('data-attachment-id'),
        renderHTML: (attrs) =>
          attrs.attachmentId ? { 'data-attachment-id': attrs.attachmentId } : {},
      },
      // `data-width` survives the API sanitizer; plain `width` is still parsed from pasted markup.
      width: {
        default: null,
        parseHTML: (el) => {
          const e = el as HTMLElement
          return e.getAttribute('data-width') ?? e.getAttribute('width')
        },
        renderHTML: (attrs) => (attrs.width ? { 'data-width': attrs.width } : {}),
      },
    }
  },
  parseHTML() {
    // Mirrors the base `allowBase64: false` guard so pasted data URIs never reach saved HTML.
    const allowBase64 = (this.options as { allowBase64?: boolean }).allowBase64
    return [
      { tag: allowBase64 ? 'img[src]' : 'img[src]:not([src^="data:"])' },
      { tag: 'img[data-attachment-id]' },
    ]
  },
  addNodeView() {
    return ReactNodeViewRenderer(DocImageView)
  },
})
