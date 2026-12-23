import { BlockersWorkspace } from '@/features/blockers/components/blockers-workspace'

interface ProjectBlockersTabProps {
  projectId: string
}

export function ProjectBlockersTab({ projectId }: ProjectBlockersTabProps) {
  return <BlockersWorkspace projectId={projectId} embedded />
}
