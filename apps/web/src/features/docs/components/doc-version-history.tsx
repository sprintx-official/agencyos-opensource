import { VersionHistoryView } from '@/features/version-history'

interface DocVersionHistoryProps {
  docId: string
  title: string
  onClose: () => void
  onRestored: () => void
}

export function DocVersionHistory({ docId, title, onClose, onRestored }: DocVersionHistoryProps) {
  return (
    <VersionHistoryView
      subject={{ kind: 'DOCUMENT', id: docId }}
      currentTitle={title}
      onClose={onClose}
      onRestored={onRestored}
    />
  )
}
