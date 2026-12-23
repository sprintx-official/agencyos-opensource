import { EntityDetailMoreMenu } from '@/shared/components/entity-detail-more-menu'
import { Download, History } from 'lucide-react'

export function TaskDetailMoreMenu({
  onCopy,
  onDelete,
  canDelete,
  canEdit,
  onDescriptionHistory,
  onExportBugReport,
}: {
  onCopy: () => void
  onDelete: () => void
  canDelete: boolean
  canEdit: boolean
  onDescriptionHistory?: () => void
  onExportBugReport?: () => void
}) {
  return (
    <EntityDetailMoreMenu
      entityLabel="task"
      onCopy={onCopy}
      onDelete={onDelete}
      canDelete={canDelete}
      actions={[
        ...(onExportBugReport
          ? [{ label: 'Export client PDF', icon: Download, onSelect: onExportBugReport }]
          : []),
        ...(canEdit && onDescriptionHistory
          ? [{ label: 'Description history', icon: History, onSelect: onDescriptionHistory }]
          : []),
      ]}
    />
  )
}
