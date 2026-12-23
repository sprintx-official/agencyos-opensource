import { useMemo } from 'react'
import { buildVersionHistoryDiff } from '../diff/version-history-diff'
import { sanitizeVersionHistoryHtml } from '../diff/version-history-html'
import '../version-history.css'

interface VersionHistoryPreviewProps {
  content: string
  comparisonContent?: string | null
}

export function VersionHistoryPreview({ content, comparisonContent }: VersionHistoryPreviewProps) {
  const html = useMemo(
    () =>
      comparisonContent === null || comparisonContent === undefined
        ? sanitizeVersionHistoryHtml(content)
        : buildVersionHistoryDiff(comparisonContent, content),
    [comparisonContent, content],
  )

  return (
    <div aria-label="Version preview" className="tiptap-editor version-history-preview">
      <div className="tiptap" dangerouslySetInnerHTML={{ __html: html }} />
    </div>
  )
}
