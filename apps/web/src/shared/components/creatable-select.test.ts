import { describe, expect, it } from 'vitest'
import {
  CREATABLE_SELECT_DROPDOWN_CLASS,
  getCreatableSelectPortalTarget,
} from './creatable-select-utils'

describe('CreatableSelect portal behavior', () => {
  it('uses the active modal dialog as the portal target when nested in one', () => {
    const dialog = { id: 'dialog' }
    const container = {
      closest: (selector: string) => (selector === '[role="dialog"]' ? dialog : null),
    }
    const fallback = { id: 'body' }

    expect(getCreatableSelectPortalTarget(container, fallback)).toBe(dialog)
  })

  it('keeps dropdowns above shared modals', () => {
    expect(CREATABLE_SELECT_DROPDOWN_CLASS).toContain('z-[9999]')
  })
})
