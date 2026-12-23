import type { FieldConfig, ValueEditorKind } from '@/shared/components/filter'
import type { AccountFilterField, AccountFilterOperator } from '@agencyos/validation'

const ENUM_OPS_MULTI: AccountFilterOperator[] = ['is_any_of', 'is_not', 'is_empty', 'is_not_empty']
const ENUM_OPS_REQUIRED: AccountFilterOperator[] = ['is_any_of', 'is_not']
const SINGLE_ENUM_OPS: AccountFilterOperator[] = ['is', 'is_not', 'is_empty', 'is_not_empty']
const TEXT_OPS: AccountFilterOperator[] = ['contains', 'is_empty', 'is_not_empty']
const DATE_OPS: AccountFilterOperator[] = [
  'on',
  'before',
  'after',
  'between',
  'is_empty',
  'is_not_empty',
]
const NUMBER_OPS: AccountFilterOperator[] = [
  'eq',
  'neq',
  'gt',
  'lt',
  'between',
  'is_empty',
  'is_not_empty',
]
const BOOL_OPS: AccountFilterOperator[] = ['is_true', 'is_false']

function dateEditor(op: AccountFilterOperator): ValueEditorKind {
  if (op === 'between') return 'date-range'
  if (op === 'is_empty' || op === 'is_not_empty') return 'none'
  return 'date'
}
function numberEditor(op: AccountFilterOperator): ValueEditorKind {
  if (op === 'between') return 'number-range'
  if (op === 'is_empty' || op === 'is_not_empty') return 'none'
  return 'number'
}
function textEditor(op: AccountFilterOperator): ValueEditorKind {
  if (op === 'contains') return 'text'
  return 'none'
}
function editorFactory(editor: ValueEditorKind) {
  return (op: AccountFilterOperator): ValueEditorKind =>
    op === 'is_empty' || op === 'is_not_empty' ? 'none' : editor
}

const ACCOUNT_STATUS_OPTIONS = [
  { value: 'PROSPECT', label: 'Prospect' },
  { value: 'INQUIRY', label: 'Inquiry' },
  { value: 'CONTACTED', label: 'Contacted' },
  { value: 'ENGAGED', label: 'Engaged' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'INACTIVE', label: 'Inactive' },
  { value: 'CHURNED', label: 'Churned' },
  { value: 'LOST', label: 'Lost' },
]

const SOURCE_OPTIONS = [
  { value: 'UPWORK', label: 'Upwork' },
  { value: 'FIVERR', label: 'Fiverr' },
  { value: 'LINKEDIN', label: 'LinkedIn' },
  { value: 'REFERRAL', label: 'Referral' },
  { value: 'DIRECT', label: 'Direct' },
  { value: 'WEBSITE', label: 'Website' },
]

const PLATFORM_OPTIONS = [
  { value: 'WHATSAPP', label: 'WhatsApp' },
  { value: 'SLACK', label: 'Slack' },
  { value: 'EMAIL', label: 'Email' },
  { value: 'UPWORK', label: 'Upwork' },
  { value: 'FIVERR', label: 'Fiverr' },
  { value: 'TEAMS', label: 'Teams' },
  { value: 'TELEGRAM', label: 'Telegram' },
  { value: 'LINKEDIN', label: 'LinkedIn' },
  { value: 'WEBSITE', label: 'Website' },
  { value: 'DIRECT', label: 'Direct' },
  { value: 'OTHER', label: 'Other' },
]

const DIRECTION_OPTIONS = [
  { value: 'INBOUND', label: 'Inbound' },
  { value: 'OUTBOUND', label: 'Outbound' },
]

const LOST_REASON_OPTIONS = [
  { value: 'NO_REPLY', label: 'No reply' },
  { value: 'LOW_BUDGET', label: 'Low budget' },
  { value: 'OUT_OF_SCOPE', label: 'Out of scope' },
  { value: 'WENT_ELSEWHERE', label: 'Went elsewhere' },
  { value: 'SCAM', label: 'Scam' },
  { value: 'OTHER', label: 'Other' },
]

export const ACCOUNT_FIELDS: FieldConfig<AccountFilterField, AccountFilterOperator>[] = [
  {
    field: 'status',
    label: 'Status',
    category: 'pipeline',
    operators: ENUM_OPS_REQUIRED,
    defaultOp: 'is_any_of',
    editorFor: editorFactory('multi-enum'),
    options: ACCOUNT_STATUS_OPTIONS,
  },
  {
    field: 'direction',
    label: 'Direction',
    category: 'pipeline',
    operators: SINGLE_ENUM_OPS,
    defaultOp: 'is',
    editorFor: editorFactory('single-enum'),
    options: DIRECTION_OPTIONS,
  },
  {
    field: 'source',
    label: 'Source',
    category: 'pipeline',
    operators: ENUM_OPS_MULTI,
    defaultOp: 'is_any_of',
    editorFor: editorFactory('multi-enum'),
    options: SOURCE_OPTIONS,
  },
  {
    field: 'salesChannel',
    label: 'Sales channel',
    category: 'pipeline',
    operators: ['is_any_of', 'is_empty', 'is_not_empty'],
    defaultOp: 'is_any_of',
    editorFor: editorFactory('account:multi-channel'),
  },
  {
    field: 'tag',
    label: 'Tag',
    category: 'attributes',
    operators: ENUM_OPS_MULTI,
    defaultOp: 'is_any_of',
    editorFor: editorFactory('account:multi-tag'),
  },
  {
    field: 'platforms',
    label: 'Platforms',
    category: 'attributes',
    operators: ENUM_OPS_MULTI,
    defaultOp: 'is_any_of',
    editorFor: editorFactory('multi-enum'),
    options: PLATFORM_OPTIONS,
  },
  {
    field: 'country',
    label: 'Country',
    category: 'attributes',
    operators: ENUM_OPS_MULTI,
    defaultOp: 'is_any_of',
    editorFor: editorFactory('account:multi-country'),
  },
  {
    field: 'owner',
    label: 'Owner',
    category: 'people',
    operators: ['is_any_of', 'is_empty', 'is_not_empty'],
    defaultOp: 'is_any_of',
    editorFor: editorFactory('account:multi-owner'),
  },
  {
    field: 'createdBy',
    label: 'Created by',
    category: 'people',
    operators: ['is_any_of'],
    defaultOp: 'is_any_of',
    editorFor: editorFactory('account:multi-creator'),
  },
  {
    field: 'estimatedValue',
    label: 'Estimated value',
    category: 'value',
    operators: NUMBER_OPS,
    defaultOp: 'gt',
    editorFor: numberEditor,
  },
  {
    field: 'lostReason',
    label: 'Lost reason',
    category: 'pipeline',
    operators: ['is_any_of', 'is_empty', 'is_not_empty'],
    defaultOp: 'is_any_of',
    editorFor: editorFactory('multi-enum'),
    options: LOST_REASON_OPTIONS,
  },
  {
    field: 'lostNote',
    label: 'Lost note',
    category: 'pipeline',
    operators: TEXT_OPS,
    defaultOp: 'contains',
    editorFor: textEditor,
  },
  {
    field: 'email',
    label: 'Email',
    category: 'attributes',
    operators: TEXT_OPS,
    defaultOp: 'contains',
    editorFor: textEditor,
  },
  {
    field: 'phone',
    label: 'Phone',
    category: 'attributes',
    operators: TEXT_OPS,
    defaultOp: 'contains',
    editorFor: textEditor,
  },
  {
    field: 'lastContactDate',
    label: 'Last touch',
    category: 'dates',
    operators: DATE_OPS,
    defaultOp: 'before',
    editorFor: dateEditor,
  },
  {
    field: 'nextStepDueAt',
    label: 'Next-step due',
    category: 'dates',
    operators: DATE_OPS,
    defaultOp: 'before',
    editorFor: dateEditor,
  },
  {
    field: 'contactedAt',
    label: 'First contacted',
    category: 'dates',
    operators: DATE_OPS,
    defaultOp: 'after',
    editorFor: dateEditor,
  },
  {
    field: 'createdAt',
    label: 'Created at',
    category: 'dates',
    operators: DATE_OPS,
    defaultOp: 'after',
    editorFor: dateEditor,
  },
  {
    field: 'updatedAt',
    label: 'Updated at',
    category: 'dates',
    operators: DATE_OPS,
    defaultOp: 'after',
    editorFor: dateEditor,
  },
  {
    field: 'hasNextStep',
    label: 'Has next step',
    category: 'flags',
    operators: BOOL_OPS,
    defaultOp: 'is_true',
    editorFor: () => 'none',
  },
  {
    field: 'hasOpenProject',
    label: 'Has open project',
    category: 'flags',
    operators: BOOL_OPS,
    defaultOp: 'is_true',
    editorFor: () => 'none',
  },
]

export const CATEGORY_LABELS: Record<string, string> = {
  pipeline: 'Pipeline',
  people: 'People',
  value: 'Value',
  dates: 'Dates',
  attributes: 'Attributes',
  flags: 'Flags',
}
