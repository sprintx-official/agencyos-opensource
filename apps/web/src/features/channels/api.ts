import { api } from '@/shared/lib/api'
import type { Channel, CreateChannelInput, RenameChannelInput, AddMembersInput } from './types'

export async function fetchChannel(id: string): Promise<Channel> {
  const res = await api.get(`/channels/${id}`)
  return res.data.data
}

export async function createChannel(input: CreateChannelInput): Promise<Channel> {
  const res = await api.post('/channels', input)
  return res.data.data
}

export async function renameChannel(id: string, input: RenameChannelInput): Promise<void> {
  await api.patch(`/channels/${id}`, input)
}

export async function archiveChannel(id: string): Promise<void> {
  await api.delete(`/channels/${id}`)
}

export async function addMembers(id: string, input: AddMembersInput): Promise<void> {
  await api.post(`/channels/${id}/members`, input)
}

export async function removeMember(id: string, userId: string): Promise<void> {
  await api.delete(`/channels/${id}/members/${userId}`)
}
