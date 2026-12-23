import type { Server } from 'socket.io'
import {
  hydrateReferences,
  type MessageReferenceInput,
} from '../../modules/project-chat/project-chat.references'

// Hydrates references per connected viewer and emits to each one separately so
// doc/file titles a viewer can't access never travel to their socket. Iterates
// the room's actual sockets, not membership rows — covers OWNERs, project
// creators, and account-assigned BD users admitted by checkProjectAccess but
// absent from ProjectMember.
export async function emitWithHydratedReferences(
  io: Server,
  roomName: string,
  references: MessageReferenceInput[],
  emitForUser: (forUser: {
    userId: string
    references: Awaited<ReturnType<typeof hydrateReferences>>
  }) => Promise<void>,
): Promise<void> {
  const sockets = await io.in(roomName).fetchSockets()
  const userMap = new Map<string, string>()
  for (const s of sockets as unknown as { userId?: string; userRole?: string }[]) {
    if (s.userId && s.userRole) userMap.set(s.userId, s.userRole)
  }
  await Promise.all(
    Array.from(userMap.entries()).map(async ([userId, userRole]) => {
      const refs = await hydrateReferences(userId, userRole, references)
      await emitForUser({ userId, references: refs })
    }),
  )
}
