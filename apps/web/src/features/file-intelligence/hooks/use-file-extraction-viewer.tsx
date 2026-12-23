import { useEffect, useState } from 'react'
import { FileContextMenu } from '../components/file-context-menu'
import { FileViewerPanel } from '../components/file-viewer-panel'
import type { FileRecord } from '@/features/files/types'
import type { ExtractionStatusUi } from '../types'

interface MenuState {
  attachmentId: string
  status: ExtractionStatusUi
  x: number
  y: number
}

interface ViewerState {
  id: string
  name: string
  mime: string
  childCount: number
}

interface HookResult {
  openMenu: (e: React.MouseEvent, file: FileRecord) => void
  openViewer: (file: FileRecord) => void
  contextMenu: React.ReactNode
  viewerPanel: React.ReactNode
}

export function useFileExtractionViewer(files: FileRecord[]): HookResult {
  const [menu, setMenu] = useState<MenuState | null>(null)
  const [viewer, setViewer] = useState<ViewerState | null>(null)

  useEffect(() => {
    if (!menu) return
    const handler = () => setMenu(null)
    window.addEventListener('click', handler)
    return () => window.removeEventListener('click', handler)
  }, [menu])

  const openMenu = (e: React.MouseEvent, file: FileRecord) => {
    e.preventDefault()
    setMenu({
      attachmentId: file.id,
      status: (file.extractionStatus ?? 'NOT_QUEUED') as ExtractionStatusUi,
      x: e.clientX,
      y: e.clientY,
    })
  }

  const openViewer = (file: FileRecord) => {
    setViewer({
      id: file.id,
      name: file.fileName,
      mime: file.mimeType,
      childCount: file.childCount ?? 0,
    })
  }

  const siblings = files.map((f) => ({
    id: f.id,
    name: f.fileName,
    mime: f.mimeType,
    childCount: f.childCount ?? 0,
  }))

  const contextMenu = menu ? (
    <FileContextMenu
      attachmentId={menu.attachmentId}
      status={menu.status}
      onOpen={() => {
        const f = files.find((x) => x.id === menu.attachmentId)
        if (f) openViewer(f)
        setMenu(null)
      }}
      onClose={() => setMenu(null)}
      position={{ x: menu.x, y: menu.y }}
    />
  ) : null

  const viewerPanel = viewer ? (
    <FileViewerPanel
      key={viewer.id}
      attachmentId={viewer.id}
      fileName={viewer.name}
      mimeType={viewer.mime}
      childCount={viewer.childCount}
      siblings={siblings}
      onClose={() => setViewer(null)}
    />
  ) : null

  return { openMenu, openViewer, contextMenu, viewerPanel }
}
