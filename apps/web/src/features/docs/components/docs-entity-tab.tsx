import { useState, useEffect, useRef, useCallback } from 'react'
import { DocsListPage } from './docs-list-page'
import { DocsEditorView } from './docs-editor-view'

interface DocsEntityTabProps {
  entityType: 'project' | 'account' | 'deliverable'
  entityId: string
}

interface OpenDoc {
  docId: string
  openHistory: boolean
}

export function DocsEntityTab({ entityType, entityId }: DocsEntityTabProps) {
  const [openDoc, setOpenDoc] = useState<OpenDoc | null>(null)

  const containerRef = useRef<HTMLDivElement | null>(null)
  const [height, setHeight] = useState(500)

  const measure = useCallback(() => {
    if (containerRef.current) {
      const top = containerRef.current.getBoundingClientRect().top
      const bottomPad = window.innerWidth >= 768 ? 36 : 96
      setHeight(Math.max(300, window.innerHeight - top - bottomPad))
    }
  }, [])

  const setContainerRef = useCallback(
    (node: HTMLDivElement | null) => {
      containerRef.current = node
      if (node) {
        measure()
        requestAnimationFrame(measure)
      }
    },
    [measure],
  )

  useEffect(() => {
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [measure])

  const scope = {
    projectId: entityType === 'project' ? entityId : undefined,
    accountId: entityType === 'account' ? entityId : undefined,
    deliverableId: entityType === 'deliverable' ? entityId : undefined,
  }

  return (
    <div ref={setContainerRef} className="flex flex-col min-h-0" style={{ height }}>
      {openDoc ? (
        <DocsEditorView
          embedded
          docId={openDoc.docId}
          openHistoryOnMount={openDoc.openHistory}
          onSelectDoc={(docId) => setOpenDoc({ docId, openHistory: false })}
          onBack={() => setOpenDoc(null)}
        />
      ) : (
        <DocsListPage
          embedded
          {...scope}
          onSelectDoc={(docId) => setOpenDoc({ docId, openHistory: false })}
          onOpenHistory={(docId) => setOpenDoc({ docId, openHistory: true })}
        />
      )}
    </div>
  )
}
