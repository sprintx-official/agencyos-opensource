import { useCallback, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { PdfPreviewLoading } from './pdf-preview-loading'
import { Page, type PageProps } from 'react-pdf'
import 'react-pdf/dist/Page/AnnotationLayer.css'
import 'react-pdf/dist/Page/TextLayer.css'
import {
  createPageLayout,
  getVisiblePage,
  getPageWindow,
  restoreReadingPosition,
} from './pdf-page-layout'

interface PdfPageStackProps {
  count: number
  page: number
  scale: number
  viewportRef: RefObject<HTMLDivElement | null>
  onVisiblePageChange?: (page: number) => void
  onReady?: () => void
  onError?: () => void
}

export function PdfPageStack({
  count,
  page,
  scale,
  viewportRef,
  onVisiblePageChange,
  onReady,
  onError,
}: PdfPageStackProps) {
  const [viewport, setViewport] = useState({ width: 0, height: 0, top: 0 })
  const [ratios, setRatios] = useState<ReadonlyMap<number, number>>(new Map())
  const width = Math.round(viewport.width * scale)
  const layout = useMemo(() => createPageLayout(count, width, ratios), [count, width, ratios])
  const previousLayout = useRef(layout)
  const initialized = useRef(false)
  const reportedReady = useRef(false)
  const scrollTop = useRef(0)
  const visiblePage = useRef(1)
  const onVisiblePageChangeRef = useRef(onVisiblePageChange)
  onVisiblePageChangeRef.current = onVisiblePageChange
  const layoutRef = useRef(layout)
  layoutRef.current = layout

  useLayoutEffect(() => {
    const element = viewportRef.current
    if (!element) return
    const measure = () => {
      scrollTop.current = element.scrollTop
      setViewport({
        width: element.clientWidth,
        height: element.clientHeight,
        top: element.scrollTop,
      })
    }
    const onScroll = () => {
      scrollTop.current = element.scrollTop
      setViewport((current) => ({ ...current, top: element.scrollTop }))
      const nextPage = getVisiblePage(layoutRef.current, element.scrollTop, element.clientHeight)
      if (visiblePage.current !== nextPage) {
        visiblePage.current = nextPage
        onVisiblePageChangeRef.current?.(nextPage)
      }
    }
    measure()
    if (document.activeElement === element.closest('[role="dialog"]'))
      element.focus({ preventScroll: true })
    element.addEventListener('scroll', onScroll, { passive: true })
    const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(measure)
    observer?.observe(element)
    return () => {
      observer?.disconnect()
      element.removeEventListener('scroll', onScroll)
    }
  }, [viewportRef])

  useLayoutEffect(() => {
    const element = viewportRef.current
    if (!element || width <= 0) return
    if (!initialized.current || visiblePage.current !== page) {
      initialized.current = true
      visiblePage.current = page
      element.scrollTop = layout.offsets[Math.min(count - 1, Math.max(0, page - 1))]
    } else if (previousLayout.current !== layout) {
      element.scrollTop = restoreReadingPosition(previousLayout.current, layout, scrollTop.current)
    }
    scrollTop.current = element.scrollTop
    previousLayout.current = layout
    setViewport((current) =>
      current.top === element.scrollTop ? current : { ...current, top: element.scrollTop },
    )
  }, [count, layout, page, viewportRef, width])

  const measurePage = useCallback(
    (index: number, pdfPage: Parameters<NonNullable<PageProps['onLoadSuccess']>>[0]) => {
      const dimensions = pdfPage.getViewport({ scale: 1 })
      const ratio = dimensions.height / dimensions.width
      setRatios((current) => {
        if (current.get(index) === ratio) return current
        return new Map(current).set(index, ratio)
      })
    },
    [],
  )

  const range = getPageWindow(layout, viewport.top, viewport.height)
  const pages = []
  for (let index = range.start; width > 0 && index <= range.end; index++) {
    pages.push(
      <div
        key={index}
        data-pdf-page={index + 1}
        role="group"
        aria-label={`Page ${index + 1}`}
        className="absolute left-0 bg-white text-ink shadow-2xl"
        style={{ top: layout.offsets[index], width, height: layout.heights[index] }}
      >
        <Page
          pageNumber={index + 1}
          width={width}
          devicePixelRatio={Math.min(window.devicePixelRatio || 1, 1.5)}
          onLoadSuccess={(pdfPage) => measurePage(index, pdfPage)}
          onRenderSuccess={() => {
            if (!reportedReady.current && index + 1 === visiblePage.current) {
              reportedReady.current = true
              onReady?.()
            }
          }}
          onLoadError={onError}
          onRenderError={onError}
          renderAnnotationLayer
          renderTextLayer
          loading={<PdfPreviewLoading page />}
          error={
            <div className="p-4 text-center text-sm text-muted">
              Could not render page {index + 1}.
            </div>
          }
        />
      </div>,
    )
  }

  return (
    <div
      data-testid="pdf-page-stack"
      className="relative mx-auto"
      style={{ width, height: layout.totalHeight }}
    >
      {pages}
    </div>
  )
}
