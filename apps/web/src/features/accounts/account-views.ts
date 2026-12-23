export type AccountView = 'workspace' | 'kanban' | 'list'

export const ACCOUNT_VIEWS: { key: AccountView; label: string; path: string }[] = [
  { key: 'workspace', label: 'Workspace', path: '/accounts/workspace' },
  { key: 'kanban', label: 'Kanban', path: '/accounts/kanban' },
  { key: 'list', label: 'List', path: '/accounts/list' },
]
