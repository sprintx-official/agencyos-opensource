import { useState, useRef } from 'react'
import { toast } from 'sonner'
import type { DocInfo } from '@agencyos/types'
import { useUpdateDoc } from '../hooks/use-docs'
import { useDocBreadcrumbs } from '../hooks/use-doc-tree'
import { DocLinkPopover } from './doc-link-popover'

interface DocLinkPillProps {
  doc: DocInfo
  canEdit: boolean
}

export function DocLinkPill({ doc, canEdit }: DocLinkPillProps) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const updateDoc = useUpdateDoc()
  const isSubPage = !!doc.parentId
  const { data: breadcrumbs } = useDocBreadcrumbs(isSubPage ? doc.id : null)
  const rootTitle = breadcrumbs?.[0]?.title

  const projectName = doc.project?.name
  const clientName = doc.account?.name
  const linkLabel = projectName
    ? `Project: ${projectName}`
    : clientName
      ? `Client: ${clientName}`
      : null

  if (isSubPage) {
    return (
      <span
        className="inline-flex items-center gap-1 text-[11px] text-muted cursor-default"
        title="Open the top-level doc to change"
      >
        {linkLabel ? `Inherited · ${linkLabel}` : 'Inherited'}
        {rootTitle && <span className="text-muted/70">from “{rootTitle}”</span>}
      </span>
    )
  }

  if (!canEdit && !linkLabel) return null

  const handleApply = (next: { projectId: string | null; accountId: string | null }) => {
    updateDoc.mutate(
      { docId: doc.id, data: next },
      {
        onSuccess: () => {
          if (next.projectId === null && next.accountId === null) {
            toast.success('Doc unlinked')
          } else {
            toast.success('Doc linked')
          }
        },
        onError: (err: unknown) => {
          const code = (err as { response?: { data?: { error?: { code?: string } } } })?.response
            ?.data?.error?.code
          if (code === 'CANNOT_LINK_SUBPAGE') {
            toast.error('Sub-pages inherit from the top-level doc')
          } else if (code === 'NOT_FOUND') {
            toast.error('Project not found')
          } else {
            toast.error('Failed to update link')
          }
        },
      },
    )
  }

  return (
    <div ref={ref} className="relative inline-flex">
      <button
        data-manage-value="docs"
        onClick={() => canEdit && setOpen((v) => !v)}
        disabled={!canEdit}
        className={`text-[11px] inline-flex items-center gap-1 rounded-full px-2 py-0.5 transition-colors ${
          linkLabel
            ? 'text-ink bg-warm hover:bg-warm/70'
            : 'text-muted border border-dashed border-border hover:bg-warm'
        } ${!canEdit ? 'cursor-default' : ''}`}
      >
        {linkLabel ?? '+ Link to project or client'}
      </button>
      <DocLinkPopover
        open={open}
        currentProjectId={doc.projectId ?? null}
        currentAccountId={doc.accountId ?? null}
        onClose={() => setOpen(false)}
        onApply={handleApply}
      />
    </div>
  )
}
