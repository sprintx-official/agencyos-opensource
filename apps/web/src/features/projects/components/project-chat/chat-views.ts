export type ChatView =
  | 'chat'
  | 'calendar'
  | 'tasks'
  | 'deliverables'
  | 'docs'
  | 'blockers'
  | 'files'

export type ChatViewScope = 'project' | 'dm' | 'self' | 'none'

const PROJECT_VIEWS: ChatView[] = [
  'chat',
  'tasks',
  'calendar',
  'deliverables',
  'docs',
  'blockers',
  'files',
]
const DM_VIEWS: ChatView[] = ['chat', 'tasks', 'calendar', 'blockers']
const SELF_VIEWS: ChatView[] = ['tasks', 'calendar', 'deliverables', 'blockers']

const DEFAULT_VIEW: Record<ChatViewScope, ChatView> = {
  project: 'chat',
  dm: 'chat',
  self: 'tasks',
  none: 'chat',
}

export const CHAT_VIEW_LABELS: Record<ChatView, string> = {
  chat: 'Chat',
  calendar: 'Calendar',
  tasks: 'Tasks',
  deliverables: 'Deliverables',
  docs: 'Docs',
  blockers: 'Blockers',
  files: 'Files',
}

export function chatViewsForScope(scope: ChatViewScope): ChatView[] {
  if (scope === 'project') return PROJECT_VIEWS
  if (scope === 'dm') return DM_VIEWS
  if (scope === 'self') return SELF_VIEWS
  return []
}

export function resolveChatView(value: string | null, scope: ChatViewScope): ChatView {
  const views = chatViewsForScope(scope)
  const match = views.find((view) => view === value)
  return match ?? DEFAULT_VIEW[scope]
}
