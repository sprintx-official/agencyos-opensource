import { ProjectSelect } from '@/shared/components/project-select'
import { useEffect, useState } from 'react'
import { SelectMenu } from '@/shared/components/select-menu'
import { FieldMenu } from './kanban-card-primitives'
import type { MenuPosition } from './kanban-card-fields'
import type { ProjectInfo } from '../types'
import { useDeliverableOptions } from '../hooks/use-deliverable-options'

interface KanbanCardScopeModalProps {
  position: MenuPosition | null
  trigger: HTMLElement | null
  open: boolean
  projects: ProjectInfo[]
  projectId: string | null
  deliverableId: string | null
  onClose: () => void
  onSave: (data: {
    projectId: string | null
    deliverableId: string | null
  }) => void | Promise<unknown>
}

export function KanbanCardScopeModal({
  open,
  position,
  trigger,
  projects,
  projectId,
  deliverableId,
  onClose,
  onSave,
}: KanbanCardScopeModalProps) {
  const [draftProjectId, setDraftProjectId] = useState<string | null>(projectId)
  const [draftDeliverableId, setDraftDeliverableId] = useState<string | null>(deliverableId)
  const deliverables = useDeliverableOptions(draftProjectId)

  useEffect(() => {
    if (!open) return
    setDraftProjectId(projectId)
    setDraftDeliverableId(deliverableId)
  }, [deliverableId, open, projectId])

  const submit = async () => {
    const nextDeliverableId = draftProjectId ? draftDeliverableId : null
    const changed = draftProjectId !== projectId || nextDeliverableId !== deliverableId
    onClose()
    if (changed) await onSave({ projectId: draftProjectId, deliverableId: nextDeliverableId })
  }

  if (!open) return null
  return (
    <FieldMenu
      position={position}
      trigger={trigger}
      onClose={onClose}
      label="Project & deliverable"
    >
      <div className="w-[296px] p-2">
        <h3 className="text-sm font-semibold text-ink">Project &amp; deliverable</h3>
        <div className="mt-4 space-y-3">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-muted">Project</span>
            <ProjectSelect
              projects={projects}
              value={draftProjectId ?? ''}
              onChange={(value) => {
                setDraftProjectId(value || null)
                setDraftDeliverableId(null)
              }}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-muted">Deliverable</span>
            <SelectMenu
              ariaLabel="Deliverable"
              value={draftDeliverableId ?? ''}
              onChange={(value) => setDraftDeliverableId(value || null)}
              disabled={!draftProjectId}
              className="w-full text-xs"
              options={[
                { value: '', label: 'No deliverable' },
                ...deliverables.map((deliverable) => ({
                  value: deliverable.id,
                  label: deliverable.name,
                })),
              ]}
              searchable
            />
          </label>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg border border-border px-3 py-1.5 text-xs text-ink transition-colors hover:bg-warm"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void submit()}
            className="cursor-pointer rounded-lg bg-ink px-3 py-1.5 text-xs font-medium text-white transition-opacity hover:opacity-90"
          >
            Save
          </button>
        </div>
      </div>
    </FieldMenu>
  )
}
