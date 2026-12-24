import { BD_ROLES, SALES_ROLES } from '@agencyos/types'
import { NavIcon } from './nav-icon'

export const navItems = [
  {
    label: 'Dashboard',
    path: '/',
    roles: ['OWNER', ...BD_ROLES, 'BUILDER', 'TEAM_LEAD', 'HR'],
    icon: (
      <NavIcon>
        <rect x="3" y="3" width="7" height="7" rx="1" />
        <rect x="14" y="3" width="7" height="7" rx="1" />
        <rect x="3" y="14" width="7" height="7" rx="1" />
        <rect x="14" y="14" width="7" height="7" rx="1" />
      </NavIcon>
    ),
  },
  {
    label: 'Attendance',
    path: '/attendance',
    roles: ['OWNER', ...BD_ROLES, 'BUILDER', 'HR'],
    icon: (
      <NavIcon>
        <rect x="3" y="4" width="18" height="18" rx="2" />
        <line x1="16" y1="2" x2="16" y2="6" />
        <line x1="8" y1="2" x2="8" y2="6" />
        <line x1="3" y1="10" x2="21" y2="10" />
        <polyline points="9 15 11 17 15 13" />
      </NavIcon>
    ),
  },
  {
    label: 'Employees',
    path: '/employees',
    roles: ['OWNER', 'HR'],
    mobileHidden: true,
    icon: (
      <NavIcon>
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
      </NavIcon>
    ),
  },
  {
    label: 'Leave',
    path: '/leaves-admin',
    roles: ['OWNER', 'HR'],
    icon: (
      <NavIcon>
        <path d="M9 11l3 3L22 4" />
        <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
      </NavIcon>
    ),
  },
  {
    label: 'Assets',
    path: '/asset-management',
    roles: ['OWNER', 'HR'],
    icon: (
      <NavIcon>
        <rect x="3" y="4" width="18" height="12" rx="2" />
        <path d="M2 20h20" />
      </NavIcon>
    ),
  },
  {
    label: 'Hiring',
    path: '/hiring',
    roles: ['OWNER', 'HR', ...BD_ROLES, 'BUILDER'],
    icon: (
      <NavIcon>
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M19 8v6M22 11h-6" />
      </NavIcon>
    ),
  },
  {
    label: 'Accounts',
    path: '/accounts',
    roles: ['OWNER', ...BD_ROLES],
    mobileHidden: true,
    icon: (
      <NavIcon>
        <path d="M17 20h5v-1a4 4 0 0 0-4-4h-1M9 20H4v-1a4 4 0 0 1 4-4h1m4-4a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm6-1a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
      </NavIcon>
    ),
  },
  {
    label: 'Opportunities',
    path: '/opportunities',
    roles: ['OWNER', ...BD_ROLES],
    mobileHidden: true,
    icon: (
      <NavIcon strokeLinecap="round" strokeLinejoin="round">
        <path d="M9 18h6" />
        <path d="M10 22h4" />
        <path d="M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.2 1 2V18h6v-1.3c0-.8.4-1.5 1-2A7 7 0 0 0 12 2Z" />
      </NavIcon>
    ),
  },
  {
    label: 'Projects',
    path: '/projects',
    roles: ['OWNER', ...BD_ROLES, 'BUILDER'],
    icon: (
      <NavIcon>
        <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z" />
      </NavIcon>
    ),
  },
  {
    label: 'Conversation',
    path: '/conversations',
    roles: ['OWNER', ...BD_ROLES, 'BUILDER', 'TEAM_LEAD', 'HR'],
    icon: (
      <NavIcon>
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10Z" />
      </NavIcon>
    ),
  },
  {
    label: 'Meetings',
    path: '/meetings',
    roles: ['OWNER', ...BD_ROLES, 'BUILDER', 'HR'],
    mobileHidden: true,
    icon: (
      <NavIcon>
        <path d="M15 10l5-3v10l-5-3V10Z" />
        <rect x="3" y="7" width="12" height="10" rx="1" />
      </NavIcon>
    ),
  },
  {
    label: 'Files',
    path: '/files',
    roles: ['OWNER', ...BD_ROLES, 'BUILDER', 'TEAM_LEAD', 'HR'],
    mobileHidden: true,
    icon: (
      <NavIcon>
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6Z" />
        <polyline points="14 2 14 8 20 8" />
      </NavIcon>
    ),
  },
  {
    label: 'Documents',
    path: '/docs',
    roles: ['OWNER', ...BD_ROLES, 'BUILDER', 'TEAM_LEAD', 'HR'],
    mobileHidden: true,
    icon: (
      <NavIcon>
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6Z" />
        <polyline points="14 2 14 8 20 8" />
        <line x1="16" y1="13" x2="8" y2="13" />
        <line x1="16" y1="17" x2="8" y2="17" />
        <line x1="10" y1="9" x2="8" y2="9" />
      </NavIcon>
    ),
  },
  {
    label: 'Calendar',
    path: '/calendar',
    roles: ['OWNER', ...BD_ROLES, 'BUILDER', 'TEAM_LEAD', 'HR'],
    icon: (
      <NavIcon>
        <rect x="3" y="4" width="18" height="18" rx="2" />
        <path d="M16 2v4M8 2v4M3 10h18" />
      </NavIcon>
    ),
  },
  {
    label: 'Tasks',
    path: '/tasks',
    roles: ['OWNER', ...BD_ROLES, 'BUILDER', 'TEAM_LEAD', 'HR'],
    icon: (
      <NavIcon>
        <polyline points="9 11 12 14 22 4" />
        <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
      </NavIcon>
    ),
  },
  {
    label: 'Blockers',
    path: '/blockers',
    roles: ['OWNER', ...BD_ROLES, 'BUILDER', 'TEAM_LEAD', 'HR'],
    icon: (
      <NavIcon>
        <polygon points="7.86 2 16.14 2 22 7.86 22 16.14 16.14 22 7.86 22 2 16.14 2 7.86 7.86 2" />
        <path d="M12 8v4M12 16h.01" />
      </NavIcon>
    ),
  },
  {
    label: 'Portfolio',
    path: '/portfolio',
    roles: ['OWNER', ...BD_ROLES],
    mobileHidden: true,
    icon: (
      <NavIcon>
        <rect x="3" y="5" width="18" height="15" rx="2" />
        <path d="M8 5V3h8v2M3 11h18M10 11v2h4v-2" />
      </NavIcon>
    ),
  },
  {
    label: 'Activity',
    path: '/activity',
    roles: ['OWNER', ...BD_ROLES],
    mobileHidden: true,
    icon: (
      <NavIcon>
        <circle cx="12" cy="12" r="10" />
        <polyline points="12 6 12 12 16 14" />
      </NavIcon>
    ),
  },
  {
    label: 'Sales Channels',
    path: '/sales-channels',
    roles: [...SALES_ROLES],
    mobileHidden: true,
    icon: (
      <NavIcon>
        <path
          d="M11 5.882V19.24a1.76 1.76 0 0 1-3.417.592l-2.147-6.15M18 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm-7-1.5-.81 2.43A3.001 3.001 0 0 1 7.268 16m.748-10.662A5 5 0 0 1 18 8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </NavIcon>
    ),
  },
]

export const adminItems = [
  {
    label: 'Access Roles',
    path: '/access-roles',
    roles: ['OWNER'],
    mobileHidden: true,
    icon: (
      <NavIcon>
        <path d="M12 3 4 6v6c0 4.5 3.4 7.7 8 9 4.6-1.3 8-4.5 8-9V6l-8-3Z" />
        <path d="m9 12 2 2 4-4" />
      </NavIcon>
    ),
  },
  {
    label: 'Import Chat',
    path: '/import',
    roles: ['OWNER', ...BD_ROLES],
    mobileHidden: true,
    icon: (
      <NavIcon>
        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12" />
      </NavIcon>
    ),
  },
  {
    label: 'Settings',
    path: '/settings',
    roles: ['OWNER', ...BD_ROLES, 'BUILDER', 'TEAM_LEAD', 'HR'],
    icon: (
      <NavIcon>
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
      </NavIcon>
    ),
  },
]
