import type { ComponentType } from 'react'

export type FilterNumericRange = {
  from?: number | null
  to?: number | null
}

export type FilterDateRange = {
  from?: string | null
  to?: string | null
}

export type FilterValue =
  | string
  | number
  | boolean
  | string[]
  | FilterNumericRange
  | FilterDateRange
  | undefined

export interface FilterCondition<F extends string = string, O extends string = string> {
  id: string
  field: F
  op: O
  value?: FilterValue
}

export type ValueEditorKind =
  | 'text'
  | 'number'
  | 'number-range'
  | 'date'
  | 'date-range'
  | 'single-enum'
  | 'multi-enum'
  | 'none'
  // Open string lane for caller-registered async kinds (e.g. 'async:owner').
  // Keeps autocomplete for built-ins while allowing arbitrary registry keys.
  | (string & {})

export interface FieldOption {
  value: string
  label: string
  group?: string
}

export interface FieldConfig<F extends string = string, O extends string = string> {
  field: F
  label: string
  category?: string
  operators: O[]
  defaultOp: O
  editorFor: (op: O) => ValueEditorKind
  options?: FieldOption[]
}

export interface EditorProps {
  value: FilterValue
  onChange: (next: FilterValue) => void
  options?: FieldOption[]
}

export type LookupMap = Record<string, Map<string, string>>

export type AsyncEditorRegistry = Record<string, ComponentType<EditorProps>>

export interface PaginationInfo {
  page: number
  limit: number
  total: number
}
