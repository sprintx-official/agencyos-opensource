import { Modal } from '@/shared/components/modal'
import { useState, useRef, useEffect } from 'react'
import Image from '@tiptap/extension-image'
import { ReactNodeViewRenderer, NodeViewWrapper } from '@tiptap/react'
import type { NodeViewProps } from '@tiptap/react'

function ImageNodeView({ node, updateAttributes, selected }: NodeViewProps) {
  const src = node.attrs.src as string
  const alt = (node.attrs.alt as string) ?? ''
  const width = node.attrs.width as number | null

  const [lightbox, setLightbox] = useState(false)
  const isDragging = useRef(false)
  const imgRef = useRef<HTMLImageElement>(null)
  const wrapperRef = useRef<HTMLElement>(null)
  const dragListenersRef = useRef<{ onMove: (ev: MouseEvent) => void; onUp: () => void } | null>(
    null,
  )

  useEffect(() => {
    return () => {
      if (dragListenersRef.current) {
        document.removeEventListener('mousemove', dragListenersRef.current.onMove)
        document.removeEventListener('mouseup', dragListenersRef.current.onUp)
      }
    }
  }, [])

  const startResize = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    isDragging.current = false
    const startX = e.clientX
    const startWidth = imgRef.current?.getBoundingClientRect().width ?? width ?? 400

    const onMove = (ev: MouseEvent) => {
      isDragging.current = true
      const next = Math.round(Math.max(80, startWidth + (ev.clientX - startX)))
      updateAttributes({ width: next })
    }

    const onUp = () => {
      document.removeEventListener('mousemove', onMove)
      document.removeEventListener('mouseup', onUp)
      dragListenersRef.current = null
    }

    document.addEventListener('mousemove', onMove)
    document.addEventListener('mouseup', onUp)
    dragListenersRef.current = { onMove, onUp }
  }

  const handleClick = () => {
    if (!isDragging.current) setLightbox(true)
  }

  return (
    <NodeViewWrapper
      as="span"
      ref={wrapperRef}
      className="relative inline-block group my-2 align-top"
      style={{ maxWidth: '100%' }}
    >
      <img
        ref={imgRef}
        src={src}
        alt={alt}
        draggable={false}
        onClick={handleClick}
        style={{
          width: width ? `${width}px` : undefined,
          maxWidth: '100%',
          height: 'auto',
          display: 'block',
          borderRadius: '6px',
          cursor: 'zoom-in',
          outline: selected ? '2px solid var(--color-accent)' : undefined,
          outlineOffset: '2px',
        }}
      />

      {/* Right-edge resize handle */}
      <span
        contentEditable={false}
        onMouseDown={startResize}
        className="absolute top-1/2 -right-1.5 -translate-y-1/2 h-10 w-3 rounded-full bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity cursor-ew-resize flex items-center justify-center"
        title="Drag to resize"
      >
        <span className="block w-0.5 h-4 bg-white/80 rounded-full" />
      </span>

      {/* Corner resize handle */}
      <span
        contentEditable={false}
        onMouseDown={startResize}
        className="absolute bottom-1 right-1 w-3.5 h-3.5 rounded-sm bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity cursor-se-resize"
        title="Drag to resize"
      />

      {lightbox && (
        <Modal
          open
          onClose={() => setLightbox(false)}
          ariaLabel="Image preview"
          unstyled
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/85 cursor-zoom-out"
        >
          <img
            src={src}
            alt={alt}
            className="max-w-[90vw] max-h-[90vh] object-contain rounded-xl shadow-2xl"
            onClick={(e) => e.stopPropagation()}
            draggable={false}
          />
          <button
            onClick={() => setLightbox(false)}
            className="absolute top-4 right-4 w-9 h-9 flex items-center justify-center rounded-full bg-white/10 hover:bg-white/20 text-white text-lg transition-colors cursor-pointer"
            aria-label="Close"
          >
            ×
          </button>
        </Modal>
      )}
    </NodeViewWrapper>
  )
}

export const ResizableImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      width: {
        default: null,
        parseHTML: (el) => {
          const w = el.getAttribute('width')
          return w ? parseInt(w, 10) : null
        },
        renderHTML: (attrs) => (attrs.width ? { width: String(attrs.width) } : {}),
      },
    }
  },

  addNodeView() {
    return ReactNodeViewRenderer(ImageNodeView)
  },
})
