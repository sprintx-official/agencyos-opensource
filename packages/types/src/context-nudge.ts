export type ContextNudgeKind = 'chat' | 'meeting' | 'doc' | 'file'

export interface ContextNudgeMetadata {
  kind: 'context_nudge'
  counts: Partial<Record<ContextNudgeKind, number>>
  actorId: string
}
