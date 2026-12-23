import type { TeamsAvailableChat, TeamsChat, TeamsDestination } from '@agencyos/types'
import { api } from '@/shared/lib/api'
import type { TeamsMessagePage, TeamsStaff } from './teams-presentation'

export async function authorizeTeams(): Promise<{ authorizationUrl: string }> {
  return (await api.post('/microsoft-teams/authorize')).data.data
}

export function disconnectTeams() {
  return api.delete('/microsoft-teams/connection')
}

export async function fetchTeamsChats(destination: TeamsDestination): Promise<TeamsChat[]> {
  return (await api.get('/microsoft-teams/chats', { params: destination })).data.data
}

export function manageTeamsChat(id: string, action: 'sync' | 'stop' | 'remove') {
  if (action === 'sync') return api.post(`/microsoft-teams/chats/${id}/sync`)
  return api.delete(`/microsoft-teams/chats/${id}${action === 'stop' ? '/source' : ''}`)
}

export async function fetchTeamsDiscoverPage(
  cursor: string | undefined,
): Promise<{ items: TeamsAvailableChat[]; cursor: string | null }> {
  return (await api.get('/microsoft-teams/discover', { params: { cursor } })).data.data
}

export function linkTeamsChat(destination: TeamsDestination, chatId: string) {
  return api.post('/microsoft-teams/chats', { ...destination, chatId })
}

export async function fetchTeamsMessages(chatId: string, page: number): Promise<TeamsMessagePage> {
  return (await api.get(`/microsoft-teams/chats/${chatId}/messages`, { params: { page } })).data
    .data
}

export async function fetchActiveStaff(): Promise<TeamsStaff[]> {
  return (await api.get('/users', { params: { status: 'ACTIVE' } })).data.data
}

export async function fetchTeamsConnection() {
  return (await api.get('/microsoft-teams/connection')).data.data
}
