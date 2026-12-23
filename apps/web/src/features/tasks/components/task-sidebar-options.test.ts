import { describe, expect, it } from 'vitest'
import { withCurrentOption } from './task-sidebar-options'

describe('withCurrentOption', () => {
  it('prepends the current value when the lookup list is missing it', () => {
    expect(withCurrentOption([], 'project-1', 'Contoso Care')).toEqual([
      { id: 'project-1', name: 'Contoso Care' },
    ])
  })

  it('does not duplicate an option that already exists', () => {
    expect(
      withCurrentOption([{ id: 'project-1', name: 'Contoso Care' }], 'project-1', 'Contoso Care'),
    ).toEqual([{ id: 'project-1', name: 'Contoso Care' }])
  })
})
