import { afterEach, describe, expect, it } from 'vitest'
import { agencyOsEntityUrl } from './app-url'

const previousFrontendUrl = process.env.FRONTEND_URL

afterEach(() => {
  process.env.FRONTEND_URL = previousFrontendUrl
})

describe('agencyOsEntityUrl', () => {
  it('builds canonical entity URLs from FRONTEND_URL', () => {
    process.env.FRONTEND_URL = 'https://os.example.com/'

    expect(
      agencyOsEntityUrl({
        type: 'doc',
        id: '123e4567-e89b-42d3-a456-426614174000',
      }),
    ).toBe('https://os.example.com/docs/123e4567-e89b-42d3-a456-426614174000')
    expect(
      agencyOsEntityUrl({
        type: 'deliverable',
        id: '123e4567-e89b-42d3-a456-426614174001',
        projectId: '123e4567-e89b-42d3-a456-426614174002',
      }),
    ).toBe(
      'https://os.example.com/projects/123e4567-e89b-42d3-a456-426614174002/deliverables/123e4567-e89b-42d3-a456-426614174001',
    )
  })

  it('builds every supported entity route', () => {
    process.env.FRONTEND_URL = 'http://localhost:5173'
    const id = '123e4567-e89b-42d3-a456-426614174000'

    expect(agencyOsEntityUrl({ type: 'account', id })).toBe(`http://localhost:5173/accounts/${id}`)
    expect(agencyOsEntityUrl({ type: 'project', id })).toBe(`http://localhost:5173/projects/${id}`)
    expect(agencyOsEntityUrl({ type: 'conversation', id })).toBe(
      `http://localhost:5173/conversations/${id}`,
    )
    expect(agencyOsEntityUrl({ type: 'file', id })).toBe(`http://localhost:5173/files?fileId=${id}`)
    expect(agencyOsEntityUrl({ type: 'task', id })).toBe(`http://localhost:5173/tasks/${id}`)
    expect(agencyOsEntityUrl({ type: 'blocker', id })).toBe(`http://localhost:5173/blockers/${id}`)
  })
})
