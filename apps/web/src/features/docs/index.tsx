import { useParams } from 'react-router'
import { DocsListPage } from './components/docs-list-page'
import { DocsEditorView } from './components/docs-editor-view'

export function Docs() {
  const { docId } = useParams<{ docId?: string }>()

  if (!docId) return <DocsListPage />

  return <DocsEditorView docId={docId} />
}
