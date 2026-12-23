import type { CallIncomingEvent } from '@agencyos/types'
import type { IncomingCall } from '../store/huddle-store'

export async function findJoinableIncomingCall(args: {
  huddleId: string
  conversationId: string
  localIncomingCalls: IncomingCall[]
  fetchIncoming: () => Promise<CallIncomingEvent[]>
}): Promise<CallIncomingEvent | IncomingCall | null> {
  const local = args.localIncomingCalls.find(
    (call) => call.huddleId === args.huddleId && call.conversationId === args.conversationId,
  )
  if (local) return local

  const remote = await args.fetchIncoming()
  return (
    remote.find(
      (call) => call.huddleId === args.huddleId && call.conversationId === args.conversationId,
    ) ?? null
  )
}
