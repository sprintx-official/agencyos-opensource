export type CelebrationKind = 'deliverable_delivered' | 'project_won' | 'project_completed'

export interface CelebrationMetadata {
  kind: 'celebration'
  celebrationKind: CelebrationKind
  actorId: string
  subjectId: string
  subjectName: string
  groupedCount?: number
}
