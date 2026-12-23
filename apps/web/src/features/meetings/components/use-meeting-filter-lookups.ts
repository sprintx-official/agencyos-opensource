import {
  useMeetingClients,
  useMeetingContacts,
  useMeetingProjects,
} from '../hooks/use-meeting-lookups'

export function useMeetingFilterLookups(accountId: string, includeClients = true) {
  const { data: clients = [] } = useMeetingClients(includeClients)
  const { data: projects = [] } = useMeetingProjects()
  const { data: contacts = [] } = useMeetingContacts(accountId)

  return { clients, projects, contacts }
}
