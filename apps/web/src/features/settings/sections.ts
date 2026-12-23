import { MCP_BLOCKED_ROLES, hasRole } from '@agencyos/types'
import { canManagePolicy } from '@/shared/lib/role-access'

export interface SettingsSection {
  id: string
  label: string
}

export function visibleSections(role: string | undefined, isMobile: boolean): SettingsSection[] {
  const sections: SettingsSection[] = [{ id: 'profile', label: 'Profile' }]
  if (!isMobile) sections.push({ id: 'security', label: 'Security' })
  if (!hasRole(role, MCP_BLOCKED_ROLES)) sections.push({ id: 'tokens', label: 'Access tokens' })
  if (canManagePolicy(role)) sections.push({ id: 'rules', label: 'Company rules' })
  if (role !== 'CLIENT') sections.push({ id: 'integrations', label: 'Integrations' })
  if (role === 'OWNER') sections.push({ id: 'extraction', label: 'File extraction' })
  return sections
}
