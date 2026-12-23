import { SelectCell, type SelectOption } from '@/features/projects/deliverables-list/select-cells'
import type { TaskInfo } from '../../types'
import { useDeliverableOptions } from '../../hooks/use-deliverable-options'

export function TaskDeliverableCell({
  task,
  onSave,
}: {
  task: TaskInfo
  onSave: (value: string | null) => void
}) {
  const deliverables = useDeliverableOptions(task.projectId)

  if (!task.projectId) {
    return <span className="px-1 text-[11px] text-muted">—</span>
  }

  const options: SelectOption[] = deliverables.map((deliverable) => ({
    value: deliverable.id,
    label: deliverable.name,
  }))

  return (
    <SelectCell
      value={task.deliverableId ?? null}
      options={options}
      allowClear
      placeholder="—"
      onSave={onSave}
    />
  )
}
