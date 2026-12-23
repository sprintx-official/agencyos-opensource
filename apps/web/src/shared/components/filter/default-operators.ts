import type { FilterValue } from './types'

export const DEFAULT_OPERATOR_LABELS: Record<string, string> = {
  is: 'is',
  is_not: 'is not',
  is_any_of: 'is any of',
  is_empty: 'is empty',
  is_not_empty: 'is not empty',
  eq: '=',
  neq: '≠',
  gt: '>',
  lt: '<',
  between: 'between',
  before: 'before',
  after: 'after',
  on: 'on',
  contains: 'contains',
  is_true: 'is true',
  is_false: 'is false',
}

export function defaultValueForOp(op: string): FilterValue {
  switch (op) {
    case 'is_any_of':
    case 'is_not':
      return []
    case 'between':
      return { from: null, to: null }
    case 'is_empty':
    case 'is_not_empty':
    case 'is_true':
    case 'is_false':
      return undefined
    default:
      return ''
  }
}
