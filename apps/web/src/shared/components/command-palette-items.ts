import { BD_ROLES, SALES_ROLES, type UserRole } from '@agencyos/types'

export interface ResultItem {
  label: string
  subtitle?: string
  path: string
  type: string
  icon: 'nav' | 'plus' | 'upload' | 'account' | 'project'
}

export const allQuickActions: Array<ResultItem & { roles?: UserRole[] }> = [
  {
    label: 'Add New Account',
    path: '/accounts',
    icon: 'plus',
    type: 'Action',
    roles: ['OWNER', ...BD_ROLES],
  },
  {
    label: 'Create Project',
    path: '/projects',
    icon: 'plus',
    type: 'Action',
    roles: ['OWNER', ...BD_ROLES, 'BUILDER'],
  },
  {
    label: 'Import Chat',
    path: '/import',
    icon: 'upload',
    type: 'Action',
    roles: ['OWNER', ...BD_ROLES],
  },
]

export const allNavItems: Array<ResultItem & { roles?: UserRole[] }> = [
  {
    label: 'Dashboard',
    path: '/',
    icon: 'nav',
    type: 'Navigation',
    roles: ['OWNER', ...BD_ROLES, 'BUILDER', 'TEAM_LEAD', 'HR'],
  },
  {
    label: 'Accounts',
    path: '/accounts',
    icon: 'nav',
    type: 'Navigation',
    roles: ['OWNER', ...BD_ROLES],
  },
  {
    label: 'Projects',
    path: '/projects',
    icon: 'nav',
    type: 'Navigation',
    roles: ['OWNER', ...BD_ROLES, 'BUILDER'],
  },
  {
    label: 'Conversations',
    path: '/conversations',
    icon: 'nav',
    type: 'Navigation',
    roles: ['OWNER', ...BD_ROLES, 'BUILDER', 'TEAM_LEAD', 'HR'],
  },
  {
    label: 'Meetings',
    path: '/meetings',
    icon: 'nav',
    type: 'Navigation',
    roles: ['OWNER', ...BD_ROLES, 'BUILDER', 'HR'],
  },
  {
    label: 'Files',
    path: '/files',
    icon: 'nav',
    type: 'Navigation',
    roles: ['OWNER', ...BD_ROLES, 'BUILDER', 'TEAM_LEAD', 'HR'],
  },
  {
    label: 'Calendar',
    path: '/calendar',
    icon: 'nav',
    type: 'Navigation',
    roles: ['OWNER', ...BD_ROLES, 'BUILDER', 'TEAM_LEAD', 'HR'],
  },
  {
    label: 'Tasks',
    path: '/tasks',
    icon: 'nav',
    type: 'Navigation',
    roles: ['OWNER', ...BD_ROLES, 'BUILDER', 'TEAM_LEAD'],
  },
  {
    label: 'Prospects',
    path: '/accounts?view=prospects',
    icon: 'nav',
    type: 'Navigation',
    roles: ['OWNER', ...BD_ROLES],
  },
  {
    label: 'Activity',
    path: '/activity',
    icon: 'nav',
    type: 'Navigation',
    roles: ['OWNER', ...BD_ROLES],
  },
  {
    label: 'Settings',
    path: '/settings',
    icon: 'nav',
    type: 'Navigation',
    roles: ['OWNER', ...BD_ROLES, 'BUILDER', 'TEAM_LEAD', 'HR'],
  },
  { label: 'Workspace', path: '/team', icon: 'nav', type: 'Navigation', roles: ['OWNER', 'HR'] },
  {
    label: 'Sales Channels',
    path: '/sales-channels',
    icon: 'nav',
    type: 'Navigation',
    roles: [...SALES_ROLES],
  },
]
