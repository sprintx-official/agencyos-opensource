import { useQueryClient } from '@tanstack/react-query'
import { OpportunityDetail } from '@/features/opportunities/components/opportunity-detail'
import {
  useOpportunityDetail,
  useOpportunityDetailStatus,
} from '@/shared/hooks/use-dashboard-shared'

interface DashboardOpportunityDetailProps {
  id: string
  onClose: () => void
}

export function DashboardOpportunityDetail({ id, onClose }: DashboardOpportunityDetailProps) {
  const queryClient = useQueryClient()
  const { data } = useOpportunityDetail(id)
  const statusMutation = useOpportunityDetailStatus(id, ['dashboard-stats'])

  if (!data) return null

  return (
    <OpportunityDetail
      opportunity={data}
      onClose={onClose}
      onStatusChange={(opportunityId, status) =>
        statusMutation.mutate({ id: opportunityId, status })
      }
      onUpdated={(opportunity) => {
        queryClient.setQueryData(['opportunities', id], opportunity)
        queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] })
      }}
    />
  )
}
