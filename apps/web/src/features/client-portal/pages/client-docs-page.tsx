import { useState } from 'react'
import { useParams } from 'react-router'
import { ProjectFilter } from '../components/project-filter'
import { DocsListPage } from '@/features/docs/components/docs-list-page'
import { DocsEditorView } from '@/features/docs/components/docs-editor-view'

export function ClientDocsPage() {
  const { docId } = useParams<{ docId?: string }>()
  const [projectId, setProjectId] = useState<string | null>(null)

  if (docId) {
    return <DocsEditorView docId={docId} />
  }

  return (
    <DocsListPage
      projectId={projectId}
      headerExtra={<ProjectFilter value={projectId} onChange={setProjectId} />}
    />
  )
}
