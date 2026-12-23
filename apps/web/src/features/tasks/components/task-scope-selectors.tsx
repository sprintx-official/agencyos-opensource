import type { TaskInfo } from '../types'
import { SidebarSearchSelect } from './sidebar-search-select'
import { withCurrentOption } from './task-sidebar-options'

interface TaskScopeSelectorsProps {
  task: TaskInfo
  projects: Array<{ id: string; name: string }>
  accounts: Array<{ id: string; name: string }>
  deliverables: Array<{ id: string; name: string }>
  canEdit: boolean
  onFieldChange: (key: string, value: unknown) => void
}

export function TaskScopeSelectors({
  task,
  projects,
  accounts,
  deliverables,
  canEdit,
  onFieldChange,
}: TaskScopeSelectorsProps) {
  const accountOptions = withCurrentOption(accounts, task.accountId, task.account?.name)
  const projectOptions = withCurrentOption(projects, task.projectId, task.project?.name)
  const deliverableOptions = withCurrentOption(
    deliverables,
    task.deliverableId,
    task.deliverable?.name,
  )

  return (
    <nav
      aria-label="Task scope"
      className="flex min-w-0 flex-1 items-center overflow-hidden text-xs text-muted sm:max-w-[55%] sm:flex-none"
    >
      <SidebarSearchSelect
        options={accountOptions}
        value={task.accountId || ''}
        onChange={(value) => onFieldChange('accountId', value || null)}
        placeholder="No account"
        disabled={!canEdit}
        ariaLabel="Task account"
        variant="breadcrumb"
      />
      <span aria-hidden="true" className="shrink-0 px-0.5">
        /
      </span>
      <SidebarSearchSelect
        options={projectOptions}
        value={task.projectId || ''}
        onChange={(value) => onFieldChange('projectId', value || null)}
        placeholder="No project"
        disabled={!canEdit}
        ariaLabel="Task project"
        variant="breadcrumb"
      />
      <span aria-hidden="true" className="shrink-0 px-0.5">
        /
      </span>
      <SidebarSearchSelect
        options={deliverableOptions}
        value={task.deliverableId || ''}
        onChange={(value) => onFieldChange('deliverableId', value || null)}
        placeholder="No deliverable"
        disabled={!canEdit || !task.projectId}
        ariaLabel="Task deliverable"
        variant="breadcrumb"
      />
      <span className="hidden shrink-0 sm:inline"> / Tasks</span>
    </nav>
  )
}
