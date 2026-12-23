import { MCP_BLOCKED_ROLES, hasRole } from '@agencyos/types'

export interface SettingsSection {
  id: string
  label: string
}

export function visibleSections(role: string | undefined, isMobile: boolean): SettingsSection[] {
  const sections: SettingsSection[] = [{ id: 'profile', label: 'Profile' }]
  if (!isMobile) sections.push({ id: 'security', label: 'Security' })
  if (!hasRole(role, MCP_BLOCKED_ROLES)) sections.push({ id: 'tokens', label: 'Access tokens' })
  if (role !== 'CLIENT') sections.push({ id: 'integrations', label: 'Integrations' })
  if (role === 'OWNER') sections.push({ id: 'extraction', label: 'File extraction' })
  return sections
}
