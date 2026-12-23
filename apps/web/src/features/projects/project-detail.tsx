import { TeamsPanel } from '@/features/microsoft-teams'
import { useState, useEffect, useRef } from 'react'
import { useParams, Link, useNavigate, useSearchParams } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useDeleteProject, useProject } from '@/features/projects/api/projects'
import { useAuthStore } from '@/shared/lib/auth'
import { ProjectFormDialog } from '@/features/projects/components/project-form-dialog'
import { OverviewTab } from '@/features/projects/components/overview-tab'
import { canManageProjectMembers } from '@/features/projects/components/project-member-permissions'
import { DeliverablesTab } from '@/features/projects/components/deliverables-tab'
import { DeliverableFormDialog } from '@/features/projects/components/deliverable-form-dialog'
import { ProjectMembersDialog } from '@/features/projects/components/project-chat/project-members-dialog'
import { ProjectVaultTab } from '@/features/projects/components/project-vault-tab'
import { ProjectChat } from '@/features/projects/components/project-chat'
import { ProjectBlockersTab } from '@/features/projects/components/project-blockers-tab'
import { ProjectTasksTab } from '@/features/projects/components/project-tasks-tab'
import { DocsEntityTab } from '@/features/docs/components/docs-entity-tab'
import { useChatStore } from '@/shared/lib/chat-store'
import type { DeliverableInfo } from '@agencyos/types'

const allTabs = [
  'Overview',
  'Chat',
  'Teams',
  'Deliverables',
  'Docs',
  'Vault',
  'Blockers',
  'Tasks',
] as const

function ChatContainer({ projectId, projectName }: { projectId: string; projectName?: string }) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [height, setHeight] = useState(400)

  useEffect(() => {
    const measure = () => {
      if (containerRef.current) {
        const top = containerRef.current.getBoundingClientRect().top
        const bottomPad = window.innerWidth >= 768 ? 36 : 96
        setHeight(Math.max(300, window.innerHeight - top - bottomPad))
      }
    }
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [])

  return (
    <div ref={containerRef} style={{ height }}>
      <ProjectChat projectId={projectId} projectName={projectName} />
    </div>
  )
}

export function ProjectDetail() {
  const { id } = useParams<{ id: string }>()
  const [searchParams] = useSearchParams()
  const chatUnread = useChatStore((s) => s.projectUnreadCounts[id!] || 0)
  const userRole = useAuthStore((s) => s.user?.role)
  const currentUserId = useAuthStore((s) => s.user?.id)
  const tabs = allTabs.filter((tab) => !(userRole === 'CLIENT' && tab === 'Teams'))
  const initialTab = searchParams.get('tab') || 'Overview'
  const [activeTab, setActiveTab] = useState<string>(
    (tabs as readonly string[]).includes(initialTab) ? initialTab : 'Overview',
  )
  const [showEdit, setShowEdit] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [showDeliverableForm, setShowDeliverableForm] = useState(false)
  const [editDeliverable, setEditDeliverable] = useState<DeliverableInfo | undefined>(undefined)
  const [showAddMember, setShowAddMember] = useState(false)
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  useEffect(() => {
    const tabParam = searchParams.get('tab')
    if (!tabParam || tabParam === activeTab) return
    const nextTab = (tabs as readonly string[]).includes(tabParam) ? tabParam : 'Overview'
    if (nextTab !== activeTab) setActiveTab(nextTab)
  }, [activeTab, searchParams, tabs])

  useEffect(() => {
    if (activeTab === 'Chat' && id) {
      useChatStore.getState().clearProjectUnread(id)
    }
  }, [activeTab, id])

  const deleteMutation = useDeleteProject(id, {
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects'] })
      toast.success('Project deleted')
      navigate('/projects')
    },
    onError: () => toast.error('Failed to delete project'),
  })

  const { data: project, isLoading } = useProject(id)

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-2 border-border border-t-ink rounded-full animate-spin" />
      </div>
    )
  }

  if (!project) {
    return (
      <div className="flex flex-col items-center justify-center h-64">
        <p className="text-muted text-sm">Project not found</p>
        <Link to="/projects" className="text-sm text-ink underline mt-2">
          Back to Projects
        </Link>
      </div>
    )
  }

  const deliverables = project.deliverables || []
  const members = project.members || []
  const canManageMembers = canManageProjectMembers(members, userRole, currentUserId)

  return (
    <div className="flex flex-col h-full min-h-0">
      <nav className="flex items-center gap-2 text-sm text-muted mb-3">
        <Link to="/projects" className="hover:text-ink transition-colors">
          Projects
        </Link>
        <svg
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <polyline points="9 18 15 12 9 6" />
        </svg>
        <span className="text-ink">{project.name}</span>
      </nav>

      <div
        className={`border-b border-border flex flex-wrap overflow-x-auto items-center gap-0 ${activeTab === 'Chat' ? 'mb-3' : 'mb-6'}`}
      >
        {tabs.map((tab) => (
          <button
            key={tab}
            onClick={() => {
              setActiveTab(tab)
              navigate(`?tab=${tab}`, { replace: true })
            }}
            className={`border-b-2 text-sm px-4 pb-3 pt-1 transition-colors ${
              activeTab === tab
                ? 'border-ink text-ink font-medium'
                : 'border-transparent text-muted hover:text-ink'
            }`}
          >
            {tab}
            {tab === 'Chat' && chatUnread > 0 && (
              <span className="ml-1.5 px-1.5 py-0.5 text-[10px] font-bold bg-red-500 text-white rounded-full min-w-[18px] text-center inline-block">
                {chatUnread > 99 ? '99+' : chatUnread}
              </span>
            )}
          </button>
        ))}
      </div>

      {activeTab === 'Overview' ? (
        <OverviewTab
          project={project}
          deliverables={deliverables}
          members={members}
          userRole={userRole}
          canManageMembers={canManageMembers}
          confirmDelete={confirmDelete}
          isDeleting={deleteMutation.isPending}
          onEdit={() => setShowEdit(true)}
          onDeleteRequest={() => setConfirmDelete(true)}
          onDeleteCancel={() => setConfirmDelete(false)}
          onDeleteConfirm={() => deleteMutation.mutate()}
          onAddMember={() => setShowAddMember(true)}
        />
      ) : activeTab === 'Teams' ? (
        <TeamsPanel key={project.id} projectId={project.id} />
      ) : activeTab === 'Chat' ? (
        <ChatContainer projectId={id!} projectName={project.name} />
      ) : activeTab === 'Deliverables' ? (
        <div className="flex-1 min-h-0 flex flex-col">
          <DeliverablesTab
            projectId={id!}
            projectName={project.name}
            projectAccount={project.account}
            deliverables={deliverables}
            members={members}
            userRole={userRole}
            onAdd={() => {
              setEditDeliverable(undefined)
              setShowDeliverableForm(true)
            }}
            onEdit={(d) => {
              setEditDeliverable(d)
              setShowDeliverableForm(true)
            }}
            onViewDetail={(deliverableId) =>
              navigate(`/projects/${id}/deliverables/${deliverableId}`)
            }
          />
        </div>
      ) : activeTab === 'Docs' ? (
        <DocsEntityTab entityType="project" entityId={id!} />
      ) : activeTab === 'Vault' ? (
        <ProjectVaultTab projectId={id!} accountId={project.accountId} />
      ) : activeTab === 'Blockers' ? (
        <div className="flex-1 min-h-0 flex flex-col">
          <ProjectBlockersTab projectId={id!} />
        </div>
      ) : activeTab === 'Tasks' ? (
        <div className="flex-1 min-h-0 flex flex-col">
          <ProjectTasksTab projectId={id!} />
        </div>
      ) : null}

      <ProjectFormDialog open={showEdit} onClose={() => setShowEdit(false)} project={project} />

      <DeliverableFormDialog
        open={showDeliverableForm}
        onClose={() => {
          setShowDeliverableForm(false)
          setEditDeliverable(undefined)
        }}
        projectId={id!}
        deliverable={editDeliverable}
        members={members}
      />

      <ProjectMembersDialog
        open={showAddMember}
        onClose={() => setShowAddMember(false)}
        projectId={id!}
      />
    </div>
  )
}
