import { useMutation, useQuery } from '@tanstack/react-query'
import { Phone, Users } from 'lucide-react'
import { toast } from 'sonner'
import { extractErrorMessage } from '@/shared/lib/api'
import { getAvatarColor, getInitials } from '@/shared/lib/utils'
import {
  getHuddleEligibleMembers,
  getHuddleRecipients,
  ringHuddleMember,
} from '../api/huddle-client'
import type { HuddleParticipant } from '../store/huddle-store'

export function HuddlePeopleRail({
  huddleId,
  participants,
}: {
  huddleId: string
  participants: HuddleParticipant[]
}) {
  const members = useQuery({
    queryKey: ['huddle-members', huddleId],
    queryFn: () => getHuddleEligibleMembers(huddleId),
  })
  const ring = useMutation({
    mutationFn: (userId: string) => ringHuddleMember(huddleId, userId),
    onSuccess: async () => {
      await members.refetch()
      await getHuddleRecipients(huddleId)
      toast.success('Teammate is ringing')
    },
    onError: (error) => toast.error(extractErrorMessage(error, 'Could not ring teammate')),
  })
  return (
    <aside className="w-[min(22rem,34vw)] shrink-0 overflow-y-auto border-l border-white/[0.06] bg-[#18181b] p-4">
      <section>
        <div className="mb-3 flex items-center gap-2">
          <Users className="size-4 text-white/60" />
          <h2 className="text-sm font-semibold text-white">In this call</h2>
          <span className="ml-auto text-xs text-white/40">{participants.length}</span>
        </div>
        {participants.map((p) => (
          <div key={p.identity} className="flex items-center gap-2 py-2">
            <span
              className={`grid size-7 place-items-center rounded-md text-[10px] font-semibold ${getAvatarColor(p.name)}`}
            >
              {getInitials(p.name)}
            </span>
            <span className="truncate text-sm text-white/75">{p.name}</span>
          </div>
        ))}
      </section>
      {members.data && (
        <section className="mt-5 border-t border-white/[0.08] pt-5">
          <h2 className="mb-3 text-sm font-semibold text-white">Channel members</h2>
          {members.data.length ? (
            members.data.map((member) => (
              <div key={member.userId} className="flex items-center gap-2 py-2">
                <span
                  className={`grid size-7 place-items-center rounded-md text-[10px] font-semibold ${getAvatarColor(member.name)}`}
                >
                  {getInitials(member.name)}
                </span>
                <span className="min-w-0 flex-1 truncate text-sm text-white/75">{member.name}</span>
                <button
                  type="button"
                  onClick={() => ring.mutate(member.userId)}
                  disabled={ring.isPending}
                  className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-1 text-xs font-semibold text-zinc-900 disabled:opacity-50"
                >
                  <Phone className="size-3" />
                  {ring.isPending && ring.variables === member.userId ? 'Ringing' : 'Ring'}
                </button>
              </div>
            ))
          ) : (
            <p className="text-xs text-white/40">Everyone is already in the call.</p>
          )}
        </section>
      )}
    </aside>
  )
}
