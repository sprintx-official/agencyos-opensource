import { useEffect, useRef, useState } from 'react'
import { renderAsync } from 'docx-preview'
import { api } from '@/shared/lib/api'
import {
  MAX_DOCX_AUTO_PREVIEW_BYTES,
  MAX_DOCX_PREVIEW_BYTES,
  type PreviewFile,
} from './file-preview-types'

interface DocxViewerProps {
  file: PreviewFile
  onDownload?: () => void
  onReady?: () => void
  onError?: () => void
}

type ViewerState = 'loading' | 'ready' | 'error' | 'large' | 'too-large'

export function DocxViewer({ file, onDownload, onReady, onError }: DocxViewerProps) {
  const { fileId, url, fileSize, isLocal } = file
  const bodyHostRef = useRef<HTMLDivElement>(null)
  const styleHostRef = useRef<HTMLDivElement>(null)
  const [attempt, setAttempt] = useState(0)
  const [approvedFileKey, setApprovedFileKey] = useState<string | null>(null)
  const fileKey = `${file.fileId}:${file.url}`
  const allowLargePreview = approvedFileKey === fileKey
  const [state, setState] = useState<ViewerState>(() => getKnownSizeState(file))
  const onReadyRef = useRef(onReady)
  const onErrorRef = useRef(onError)

  useEffect(() => {
    onReadyRef.current = onReady
    onErrorRef.current = onError
  }, [onError, onReady])

  useEffect(() => {
    const bodyHost = bodyHostRef.current
    const styleHost = styleHostRef.current
    if (!bodyHost || !styleHost) return

    bodyHost.replaceChildren()
    styleHost.replaceChildren()
    if (fileSize !== undefined && fileSize > MAX_DOCX_PREVIEW_BYTES) {
      setState('too-large')
      onErrorRef.current?.()
      return
    }
    if (!allowLargePreview && fileSize !== undefined && fileSize > MAX_DOCX_AUTO_PREVIEW_BYTES) {
      setState('large')
      return
    }

    const body = document.createElement('div')
    const styles = document.createElement('div')
    bodyHost.append(body)
    styleHost.append(styles)
    const controller = new AbortController()
    let cancelled = false
    setState('loading')

    async function renderDocument() {
      try {
        const { buffer, contentLength } = isLocal
          ? await loadLocalDocument(url, controller.signal)
          : await loadStoredDocument(fileId, controller.signal)
        if (Number.isFinite(contentLength) && contentLength > MAX_DOCX_PREVIEW_BYTES) {
          if (!cancelled) {
            setState('too-large')
            onErrorRef.current?.()
          }
          return
        }
        if (
          !allowLargePreview &&
          Number.isFinite(contentLength) &&
          contentLength > MAX_DOCX_AUTO_PREVIEW_BYTES
        ) {
          if (!cancelled) {
            setState('large')
          }
          return
        }
        if (buffer.byteLength > MAX_DOCX_PREVIEW_BYTES) {
          if (!cancelled) {
            setState('too-large')
            onErrorRef.current?.()
          }
          return
        }
        if (!allowLargePreview && buffer.byteLength > MAX_DOCX_AUTO_PREVIEW_BYTES) {
          if (!cancelled) {
            setState('large')
          }
          return
        }
        await renderAsync(buffer, body, styles, {
          className: 'agency-docx',
          inWrapper: true,
          breakPages: true,
          ignoreLastRenderedPageBreak: true,
          trimXmlDeclaration: true,
        })
        if (!cancelled && !controller.signal.aborted) {
          setState('ready')
          onReadyRef.current?.()
        }
      } catch (error) {
        if (controller.signal.aborted) return
        if (error instanceof DOMException && error.name === 'AbortError') return
        if (!cancelled) {
          setState('error')
          onErrorRef.current?.()
        }
      }
    }

    void renderDocument()
    return () => {
      cancelled = true
      controller.abort()
    }
  }, [allowLargePreview, attempt, fileId, fileSize, isLocal, url])

  return (
    <div
      data-testid="docx-canvas"
      role="region"
      aria-label="Word document preview"
      tabIndex={0}
      className="relative h-full min-h-64 w-full overflow-auto bg-[#e5e5e5] outline-offset-[-2px] focus-visible:outline-2 focus-visible:outline-blue-400"
    >
      <div ref={styleHostRef} />
      <div
        ref={bodyHostRef}
        data-testid="docx-page-host"
        className={`min-h-full w-full [&_.agency-docx-wrapper]:!min-h-full [&_.agency-docx-wrapper]:!w-full [&_.agency-docx-wrapper]:!min-w-fit [&_.agency-docx-wrapper]:!bg-[#e5e5e5] ${state === 'ready' ? '' : 'invisible'}`}
      />
      {state === 'loading' && <ViewerMessage>Loading document…</ViewerMessage>}
      {state === 'large' && (
        <ViewerMessage role="status">
          <span>This is a large document and may use more memory while previewing.</span>
          <div className="flex items-center gap-2">
            <ActionButton onClick={() => setApprovedFileKey(fileKey)}>Preview anyway</ActionButton>
            {onDownload && <ActionButton onClick={onDownload}>Download</ActionButton>}
          </div>
        </ViewerMessage>
      )}
      {state === 'too-large' && (
        <ViewerMessage>
          <span>This document is too large to preview. Download it to view.</span>
          {onDownload && <ActionButton onClick={onDownload}>Download</ActionButton>}
        </ViewerMessage>
      )}
      {state === 'error' && (
        <ViewerMessage>
          <span>Could not load this document.</span>
          <div className="mt-3 flex items-center gap-2">
            <ActionButton onClick={() => setAttempt((value) => value + 1)}>Retry</ActionButton>
            {onDownload && <ActionButton onClick={onDownload}>Download</ActionButton>}
          </div>
        </ViewerMessage>
      )}
    </div>
  )
}

async function loadStoredDocument(fileId: string, signal: AbortSignal) {
  const response = await api.get<ArrayBuffer>(`/files/${fileId}/content`, {
    responseType: 'arraybuffer',
    signal,
  })
  return {
    buffer: response.data,
    contentLength: Number(response.headers['content-length']),
  }
}

async function loadLocalDocument(url: string, signal: AbortSignal) {
  const response = await fetch(url, { signal })
  if (!response.ok) throw new Error('Document request failed')
  return {
    buffer: await response.arrayBuffer(),
    contentLength: Number(response.headers.get('Content-Length')),
  }
}

function isAboveLimit(file: PreviewFile, limit: number) {
  return file.fileSize !== undefined && file.fileSize > limit
}

function getKnownSizeState(file: PreviewFile): ViewerState {
  if (isAboveLimit(file, MAX_DOCX_PREVIEW_BYTES)) return 'too-large'
  if (isAboveLimit(file, MAX_DOCX_AUTO_PREVIEW_BYTES)) return 'large'
  return 'loading'
}

function ViewerMessage({ children, role }: { children: React.ReactNode; role?: 'status' }) {
  return (
    <div
      role={role}
      className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center text-sm text-muted"
    >
      {children}
    </div>
  )
}

function ActionButton({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="mt-3 rounded-lg border border-border bg-white px-3 py-1.5 text-sm font-medium text-ink hover:bg-warm"
    >
      {children}
    </button>
  )
}
