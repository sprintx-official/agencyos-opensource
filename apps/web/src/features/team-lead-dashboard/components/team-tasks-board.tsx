import { useIsMobile } from '@/shared/hooks/use-is-mobile'
import type { ScopeArgs } from '../types'
import { TeamTasksCard } from './team-tasks-card'
import { TeamTasksKanban } from './team-tasks-kanban'

export function TeamTasksBoard({ scope }: { scope: ScopeArgs }) {
  const isMobile = useIsMobile()
  return isMobile ? <TeamTasksCard scope={scope} /> : <TeamTasksKanban scope={scope} />
}
