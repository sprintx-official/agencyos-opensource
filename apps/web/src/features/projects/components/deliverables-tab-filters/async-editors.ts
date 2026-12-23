import type { AsyncEditorRegistry } from '@/shared/components/filter'
import { MultiAssigneeEditor } from './deliverable-editors'

export const DELIVERABLE_ASYNC_EDITORS: AsyncEditorRegistry = {
  'deliverable:multi-assignee': MultiAssigneeEditor,
}
