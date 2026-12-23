import { DocumentRichEditor } from '@/features/docs/editor'
import { CompletionChecklist } from './completion-checklist'
import { EvidenceLinkField } from './evidence-link-field'
import type { TaskInfo } from '../types'

interface WorkTabProps {
  task: TaskInfo
  onDescriptionChange: (html: string) => void
  onStepsToReproduceChange: (html: string) => void
  onReproduceEvidenceUrlChange: (url: string) => void
  onRootCauseChange: (html: string) => void
  canEdit?: boolean
  isDraft?: boolean
}

export function WorkTab({
  task,
  onDescriptionChange,
  onStepsToReproduceChange,
  onReproduceEvidenceUrlChange,
  onRootCauseChange,
  canEdit = true,
  isDraft = false,
}: WorkTabProps) {
  if (task.type === 'BUG') {
    return (
      <div className="space-y-7">
        <div>
          <label className="text-[11px] font-medium uppercase tracking-wider text-muted mb-1.5 block">
            Steps to Reproduce
          </label>
          <div className="task-detail-editor task-document-editor">
            <DocumentRichEditor
              content={task.stepsToReproduce || ''}
              onChange={onStepsToReproduceChange}
              minHeight="220px"
              placeholder="Describe how to reproduce the bug..."
              editable={canEdit}
            />
          </div>
        </div>

        <EvidenceLinkField
          label="Reproduce Evidence"
          value={task.reproduceEvidenceUrl}
          onChange={onReproduceEvidenceUrlChange}
          placeholder="Paste reproduce evidence URL..."
          canEdit={canEdit}
        />

        <div>
          <label className="text-[11px] font-medium uppercase tracking-wider text-muted mb-1.5 block">
            Root Cause
          </label>
          <div className="task-detail-editor task-document-editor">
            <DocumentRichEditor
              content={task.rootCause || ''}
              onChange={onRootCauseChange}
              minHeight="220px"
              placeholder="Document the root cause..."
              editable={canEdit}
            />
          </div>
        </div>
      </div>
    )
  }

  return (
    <div>
      <div className="task-detail-editor task-document-editor">
        <DocumentRichEditor
          content={task.description || ''}
          onChange={onDescriptionChange}
          minHeight="360px"
          placeholder="Describe the task, or type / for commands..."
          editable={canEdit}
        />
      </div>

      {!isDraft && (
        <>
          <div className="h-7" />
          <CompletionChecklist
            taskId={task.id}
            items={task.checklistItems || []}
            canEdit={canEdit}
          />
        </>
      )}
    </div>
  )
}
