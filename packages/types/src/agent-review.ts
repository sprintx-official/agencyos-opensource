export interface AgentRedaction {
  start: number
  end: number
}

export interface AgentReviewInput {
  redactions: AgentRedaction[]
  approved: boolean
  detectionStatus?: 'complete' | 'failed'
}
