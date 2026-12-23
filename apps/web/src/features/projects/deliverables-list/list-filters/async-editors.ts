import type { AsyncEditorRegistry } from '@/shared/components/filter'
import {
  MultiAccountEditor,
  MultiAssigneeEditor,
  MultiProjectEditor,
  MultiSalesChannelEditor,
} from './list-editors'

export const DELIVERABLE_LIST_ASYNC_EDITORS: AsyncEditorRegistry = {
  'deliverable:multi-assignee': MultiAssigneeEditor,
  'deliverable:multi-project': MultiProjectEditor,
  'deliverable:multi-account': MultiAccountEditor,
  'deliverable:multi-sales-channel': MultiSalesChannelEditor,
}
