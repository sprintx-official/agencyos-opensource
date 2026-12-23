import { getIO } from '../socket'

export async function listRoomUserIds(room: string): Promise<Set<string>> {
  const sockets = await getIO().in(room).fetchSockets()
  return new Set(sockets.map((s) => (s as unknown as { userId: string }).userId))
}
