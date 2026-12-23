export interface PolicyDTO<Values = Record<string, unknown>> {
  values: Values
  defaults: Values
  today: string
}

export interface PolicyHistoryDTO {
  id: string
  effectiveFrom: string
  createdAt: string
  createdByName: string
  cancelledAt: string | null
  cancelledByName: string | null
  cancellable: boolean
  changes: { key: string; from: unknown; to: unknown }[]
}
