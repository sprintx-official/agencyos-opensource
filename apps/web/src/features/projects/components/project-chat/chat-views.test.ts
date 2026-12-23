import { describe, expect, it } from 'vitest'
import { chatViewsForScope, resolveChatView } from './chat-views'

describe('chatViewsForScope', () => {
  it('gives project conversations the full set', () => {
    expect(chatViewsForScope('project')).toEqual([
      'chat',
      'tasks',
      'calendar',
      'deliverables',
      'docs',
      'blockers',
      'files',
    ])
  })

  it('limits DMs to person-scoped views', () => {
    expect(chatViewsForScope('dm')).toEqual(['chat', 'tasks', 'calendar', 'blockers'])
  })

  it('gives channels and embedded chats no tabs', () => {
    expect(chatViewsForScope('none')).toEqual([])
  })

  it('gives the personal desk person-scoped views and no chat', () => {
    expect(chatViewsForScope('self')).toEqual(['tasks', 'calendar', 'deliverables', 'blockers'])
  })
})

describe('resolveChatView', () => {
  it('resolves a view available in the scope', () => {
    expect(resolveChatView('tasks', 'dm')).toBe('tasks')
  })

  it('falls back to chat for a view missing from the scope', () => {
    expect(resolveChatView('docs', 'dm')).toBe('chat')
  })

  it('offers files only in project chats', () => {
    expect(resolveChatView('files', 'project')).toBe('files')
    expect(resolveChatView('files', 'dm')).toBe('chat')
  })

  it('offers calendar in both project chats and DMs', () => {
    expect(resolveChatView('calendar', 'dm')).toBe('calendar')
    expect(resolveChatView('calendar', 'project')).toBe('calendar')
    expect(resolveChatView('calendar', 'none')).toBe('chat')
  })

  it('falls back to chat for unknown or absent params', () => {
    expect(resolveChatView('nonsense', 'project')).toBe('chat')
    expect(resolveChatView(null, 'project')).toBe('chat')
  })

  it('defaults the desk to tasks and never resolves chat', () => {
    expect(resolveChatView(null, 'self')).toBe('tasks')
    expect(resolveChatView('nonsense', 'self')).toBe('tasks')
    expect(resolveChatView('chat', 'self')).toBe('tasks')
    expect(resolveChatView('deliverables', 'self')).toBe('deliverables')
  })
})
