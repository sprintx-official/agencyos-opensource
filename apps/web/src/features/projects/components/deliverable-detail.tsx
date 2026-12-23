import { useQueryClient } from '@tanstack/react-query'
import { useParams, useNavigate, Link } from 'react-router'
import { toast } from 'sonner'
import { useDeliverable, useEntityActivity, useUpdateDeliverable } from '../api/deliverables'
import { useProject } from '../api/projects'
import { useAuthStore } from '@/shared/lib/auth'
import { deliverableStatusColors, platformStyle } from '@/shared/lib/constants'
import { relativeTimestamp } from '@/shared/lib/utils'
import { UserAvatar } from '@/shared/components/user-avatar'
import { useHideFinance, useMaskCurrency, FINANCE_MASK } from '@/shared/components/money'
import { DeliverableTasksSection } from './deliverable-tasks-section'
import { DeliveryLogSection } from './delivery-log-section'
import { TimeEntrySection } from './time-entry-section'
import { DeadlineCountdown } from './countdown-timer'
import { InlineEdit, InlineStatusEdit } from './inline-edit'
import { DetailsSidebar, DetailRow } from './deliverable-sidebar'

export function DeliverableDetail() {
  const { id: projectId, deliverableId } = useParams<{ id: string; deliverableId: string }>()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const userRole = useAuthStore((s) => s.user?.role)
  const hideFinance = useHideFinance()
  const maskCurrency = useMaskCurrency()

  const { data, isLoading } = useDeliverable(projectId, deliverableId)
  const { data: projectData } = useProject(projectId)
  const { data: activityData } = useEntityActivity('DELIVERABLE', deliverableId, 20)

  const updateMutation = useUpdateDeliverable(projectId, {
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['deliverable', deliverableId] })
      queryClient.invalidateQueries({ queryKey: ['projects', projectId] })
      queryClient.invalidateQueries({ queryKey: ['deliverables-list'] })
      toast.success('Updated')
    },
    onError: () => toast.error('Failed to update'),
  })
  const updateFields = (fields: Record<string, unknown>) =>
    updateMutation.mutate({ id: deliverableId!, fields })

  const activityEntries = activityData?.data || []

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-5 h-5 border-2 border-ink/20 border-t-ink rounded-full animate-spin" />
      </div>
    )
  }

  if (!data) {
    return (
      <div className="text-center py-20">
        <p className="text-muted text-sm">Deliverable not found</p>
        <button
          onClick={() => navigate(`/projects/${projectId}?tab=Deliverables`)}
          className="text-sm text-ink underline mt-2"
        >
          Back to Deliverables
        </button>
      </div>
    )
  }

  const d = data
  const platform = d.salesChannel ? platformStyle[d.salesChannel.platform] : null
  const assignedName = d.assignedTo ? `${d.assignedTo.firstName} ${d.assignedTo.lastName}` : null
  const isBuilder = userRole === 'BUILDER'
  const showRealDeadline = userRole === 'OWNER'
  const showInternalDeadline = true
  const showFinancials = !isBuilder && !hideFinance

  return (
    <div>
      <div className="mb-6">
        <nav className="flex items-center gap-2 text-sm text-muted mb-3">
          <Link to="/projects" className="hover:text-ink transition-colors">
            Projects
          </Link>
          <span>/</span>
          <Link
            to={`/projects/${projectId}?tab=Deliverables`}
            className="hover:text-ink transition-colors"
          >
            {projectData?.name || 'Project'}
          </Link>
          <span>/</span>
          <span className="text-ink">{d.name}</span>
        </nav>

        <div className="flex items-start justify-between">
          <div>
            <h2
              className="text-2xl mb-2"
              style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
            >
              <InlineEdit
                value={d.name}
                onSave={(name) => updateFields({ name })}
                disabled={isBuilder}
              />
            </h2>
            <div className="flex items-center gap-2 flex-wrap">
              <InlineStatusEdit
                value={d.status}
                options={deliverableStatusColors}
                onSave={(status) => updateFields({ status })}
                disabled={isBuilder}
              />
              {platform && (
                <span
                  className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${platform.bg} ${platform.text}`}
                >
                  {platform.label}
                </span>
              )}
              <span className="text-[11px] px-2 py-0.5 bg-warm rounded-full font-medium">
                {d.billingType === 'FIXED' ? 'Fixed' : 'Hourly'}
              </span>
              {d.platformOrderId && (
                <span className="text-[11px] text-muted">#{d.platformOrderId}</span>
              )}
            </div>
          </div>

          <div className="shrink-0 ml-4 min-w-[200px]">
            {!isBuilder && hideFinance && (
              <p className="text-lg font-semibold text-right text-muted">{FINANCE_MASK}</p>
            )}
            {showFinancials && (
              <p className="text-lg font-semibold text-right">
                {d.billingType === 'FIXED' ? (
                  <InlineEdit
                    value={maskCurrency(d.budget, { fallback: '$0' })}
                    onSave={(v) => {
                      const num = parseFloat(v.replace(/[^0-9.]/g, ''))
                      if (!isNaN(num)) updateFields({ budget: num })
                    }}
                  />
                ) : (
                  <>
                    <InlineEdit
                      value={maskCurrency(d.hourlyRate, { fallback: '$0' })}
                      onSave={(v) => {
                        const num = parseFloat(v.replace(/[^0-9.]/g, ''))
                        if (!isNaN(num)) updateFields({ hourlyRate: num })
                      }}
                    />
                    /hr
                  </>
                )}
              </p>
            )}
          </div>
        </div>

        {(showRealDeadline || showInternalDeadline) && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4">
            {showRealDeadline && <DeadlineCountdown label="Platform" deadline={d.realDeadline} />}
            {showInternalDeadline && (
              <DeadlineCountdown label="Internal" deadline={d.internalDeadline} />
            )}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {d.description && (
            <div className="bg-white border border-border rounded-xl px-5 py-4">
              <h3
                className="text-xl mb-3"
                style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
              >
                Description
              </h3>
              <p className="text-sm text-muted whitespace-pre-wrap">{d.description}</p>
            </div>
          )}

          <DeliveryLogSection
            projectId={projectId!}
            deliverableId={deliverableId!}
            deliveryLogs={d.deliveryLogs || []}
            userRole={userRole}
          />

          <DeliverableTasksSection projectId={projectId!} deliverableId={deliverableId!} />
        </div>

        <div className="space-y-6">
          {showFinancials ? (
            <DetailsSidebar
              d={d}
              assignedName={assignedName}
              onUpdate={updateFields}
              members={projectData?.members}
            />
          ) : (
            <div className="bg-white border border-border rounded-xl">
              <div className="px-5 py-4 border-b border-border">
                <h3
                  className="text-xl"
                  style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
                >
                  Details
                </h3>
              </div>
              <div className="divide-y divide-border">
                <DetailRow label="Assignee">
                  {assignedName ? (
                    <div className="flex items-center gap-2">
                      <UserAvatar
                        name={assignedName}
                        src={d.assignedTo?.avatarUrl}
                        userId={d.assignedTo?.id}
                        size="sm"
                      />
                      <span className="text-sm">{assignedName}</span>
                    </div>
                  ) : (
                    <span className="text-sm text-muted italic">Unassigned</span>
                  )}
                </DetailRow>
                <DetailRow label="Revisions">
                  <span className="text-sm">{d.revisionCount ?? 0}</span>
                </DetailRow>
              </div>
            </div>
          )}

          {d.billingType === 'HOURLY' && (
            <TimeEntrySection
              projectId={projectId!}
              deliverableId={deliverableId!}
              hourlyRate={showFinancials ? Number(d.hourlyRate) || 0 : 0}
            />
          )}

          {!isBuilder && (
            <div className="bg-white border border-border rounded-xl">
              <div className="px-5 py-4 border-b border-border">
                <h3
                  className="text-xl"
                  style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
                >
                  Activity
                </h3>
              </div>
              {activityEntries.length === 0 ? (
                <div className="px-5 py-8 text-center">
                  <p className="text-muted text-sm">No activity yet</p>
                </div>
              ) : (
                <div className="px-5 py-3 space-y-0">
                  {activityEntries.map((entry, i) => (
                    <div key={entry.id} className="flex gap-3">
                      <div className="flex flex-col items-center">
                        <div className="w-2 h-2 rounded-full bg-border mt-2 shrink-0" />
                        {i < activityEntries.length - 1 && (
                          <div className="w-px flex-1 bg-border" />
                        )}
                      </div>
                      <div className="pb-4 min-w-0">
                        <p className="text-sm">{entry.description}</p>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="text-[10px] text-muted">
                            {entry.user.firstName} {entry.user.lastName}
                          </span>
                          <span className="text-[10px] text-muted">
                            {relativeTimestamp(entry.createdAt)}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
