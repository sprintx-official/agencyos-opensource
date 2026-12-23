import type { FocusEvent } from 'react'
import type { RichEditorCollaboration } from '@/shared/components/rich-editor'
import type { TaskCollaborationField, TaskCollaborationStatus } from './task-collaboration-types'

export interface TaskDetailCollaboration extends Omit<RichEditorCollaboration, 'field'> {
  status: TaskCollaborationStatus
  setActiveField(field: string | null): void
}

export function editorCollaboration(
  collaboration: TaskDetailCollaboration | undefined,
  field: TaskCollaborationField,
): RichEditorCollaboration | undefined {
  return collaboration ? { ...collaboration, field } : undefined
}

export function editorFocusProps(
  collaboration: TaskDetailCollaboration | undefined,
  field: TaskCollaborationField,
) {
  return {
    onFocusCapture: () => collaboration?.setActiveField(field),
    onBlurCapture: (event: FocusEvent<HTMLDivElement>) => {
      if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
        collaboration?.setActiveField(null)
      }
    },
  }
}
