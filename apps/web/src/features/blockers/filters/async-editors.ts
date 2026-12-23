import type { AsyncEditorRegistry } from '@/shared/components/filter'
import { SingleAssigneeEditor, SingleProjectEditor } from './blocker-editors'

export const BLOCKER_ASYNC_EDITORS: AsyncEditorRegistry = {
  'blocker:single-assignee': SingleAssigneeEditor,
  'blocker:single-project': SingleProjectEditor,
}
