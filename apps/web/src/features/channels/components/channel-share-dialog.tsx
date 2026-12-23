import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { roleLabel } from '@/shared/lib/constants'
import { ShareDialog } from '@/shared/components/share-dialog'
import { addMembers, removeMember, fetchChannel } from '../api'
import { useChannelUsers } from '../hooks/use-channel-users'

interface ChannelShareDialogProps {
  channelId: string | null
  readOnly?: boolean
  onClose: () => void
}

export function ChannelShareDialog({ channelId, readOnly, onClose }: ChannelShareDialogProps) {
  const open = !!channelId
  const queryClient = useQueryClient()

  const { data: channel } = useQuery({
    queryKey: ['channel', channelId],
    queryFn: () => fetchChannel(channelId as string),
    enabled: open,
  })

  const { data: users = [] } = useChannelUsers(open)

  const addMutation = useMutation({
    mutationFn: (userId: string) => addMembers(channelId as string, { memberIds: [userId] }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['channel', channelId] })
      queryClient.invalidateQueries({ queryKey: ['conversations'] })
    },
    onError: () => toast.error('Failed to add member'),
  })

  const removeMutation = useMutation({
    mutationFn: (userId: string) => removeMember(channelId as string, userId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['channel', channelId] })
      queryClient.invalidateQueries({ queryKey: ['conversations'] })
    },
    onError: () => toast.error('Failed to remove member'),
  })

  if (!open || !channel) return null

  return (
    <ShareDialog
      open
      onClose={onClose}
      title={`Members of #${channel.title}`}
      readOnly={readOnly}
      people={channel.members.map((m) => ({
        id: m.id,
        userId: m.id,
        name: `${m.firstName} ${m.lastName}`,
        avatarUrl: m.avatarUrl,
      }))}
      candidates={users.map((u) => ({
        id: u.id,
        firstName: u.firstName,
        lastName: u.lastName,
        avatarUrl: u.avatarUrl,
        email: u.email,
        status: u.status,
        badge: u.role === 'OWNER' ? roleLabel[u.role] : undefined,
      }))}
      onAdd={(userId) => addMutation.mutateAsync(userId)}
      onRemove={(userId) => removeMutation.mutateAsync(userId)}
      pending={addMutation.isPending || removeMutation.isPending}
    />
  )
}
