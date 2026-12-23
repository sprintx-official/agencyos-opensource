import { describe, expect, it } from 'vitest'

import {
  collaboratorColor,
  taskCollaborationDocumentName,
  taskCollaborationUrl,
} from './task-collaboration-utils'

const taskId = '97e18c5d-6435-477d-aabb-88b475c60002'

describe('task collaboration utilities', () => {
  it('converts API origins to collaboration WebSocket URLs', () => {
    expect(taskCollaborationUrl('http://localhost:4000')).toBe('ws://localhost:4000/collaboration')
    expect(taskCollaborationUrl('https://os-api.example.com')).toBe(
      'wss://os-api.example.com/collaboration',
    )
  })

  it('uses one stable document name per task', () => {
    expect(taskCollaborationDocumentName(taskId)).toBe(`task:${taskId}`)
  })

  it('chooses a stable collaborator color from identity', () => {
    expect(collaboratorColor('user-1')).toBe(collaboratorColor('user-1'))
    expect(collaboratorColor('user-1')).toMatch(/^#[0-9A-F]{6}$/)
  })
})
