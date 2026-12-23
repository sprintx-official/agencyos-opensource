import { useState } from 'react'
import { useNavigate } from 'react-router'
import { useProject } from '../../api/projects'
import { useAuthStore } from '@/shared/lib/auth'
import { Spinner } from '@/shared/components/spinner'
import { DeliverablesTab } from '@/features/projects/components/deliverables-tab'
import { DeliverableFormDialog } from '@/features/projects/components/deliverable-form-dialog'
import type { DeliverableWithRefs } from '@/features/projects/components/deliverable-card'
import type { DeliverableInfo, ProjectMemberInfo } from '@agencyos/types'

interface ChatDeliverablesTabProps {
  projectId: string
}

export function ChatDeliverablesTab({ projectId }: ChatDeliverablesTabProps) {
  const navigate = useNavigate()
  const userRole = useAuthStore((s) => s.user?.role)
  const [showForm, setShowForm] = useState(false)
  const [editDeliverable, setEditDeliverable] = useState<DeliverableInfo | undefined>(undefined)

  const { data: project, isLoading } = useProject(projectId)

  if (isLoading || !project) {
    return (
      <div className="flex flex-1 items-center justify-center text-sm text-muted">
        <Spinner />
      </div>
    )
  }

  const deliverables = (project.deliverables ?? []) as DeliverableWithRefs[]
  const members = (project.members ?? []) as ProjectMemberInfo[]

  return (
    <div className="flex-1 min-h-0 flex flex-col px-5 py-4">
      <DeliverablesTab
        projectId={projectId}
        projectName={project.name}
        projectAccount={project.account}
        deliverables={deliverables}
        members={members}
        userRole={userRole}
        onAdd={() => {
          setEditDeliverable(undefined)
          setShowForm(true)
        }}
        onEdit={(deliverable) => {
          setEditDeliverable(deliverable)
          setShowForm(true)
        }}
        onViewDetail={(deliverableId) =>
          navigate(`/projects/${projectId}/deliverables/${deliverableId}`)
        }
      />

      {showForm && (
        <DeliverableFormDialog
          open={showForm}
          onClose={() => setShowForm(false)}
          projectId={projectId}
          deliverable={editDeliverable}
          members={members}
        />
      )}
    </div>
  )
}
