import type { AsyncEditorRegistry } from '@/shared/components/filter'
import { MultiAssigneeEditor, MultiProjectEditor } from './task-filter-editors'

export const TASK_ASYNC_EDITORS: AsyncEditorRegistry = {
  'task:multi-assignee': MultiAssigneeEditor,
  'task:multi-project': MultiProjectEditor,
}
