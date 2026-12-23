import { describe, expect, it } from 'vitest'
import { projectOptions } from './kanban-card-options'

describe('projectOptions', () => {
  it('unwraps the shared projects query envelope before rendering a menu', () => {
    expect(projectOptions({ data: [{ id: 'project-1', name: 'AgencyOS' }] })).toEqual([
      { id: 'project-1', name: 'AgencyOS' },
    ])
  })

  it('accepts an existing project array during cache transitions', () => {
    expect(projectOptions([{ id: 'project-2', name: 'Acme' }])).toEqual([
      { id: 'project-2', name: 'Acme' },
    ])
  })
})
