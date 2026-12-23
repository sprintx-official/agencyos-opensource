// @vitest-environment jsdom

import { describe, expect, it } from 'vitest'
import { navItems } from './sidebar-nav'

describe('internal sidebar navigation', () => {
  it('gives BD Manager the same navigation actions as BD', () => {
    const paths = (role: string) =>
      navItems.filter((item) => item.roles.includes(role)).map((item) => item.path)
    expect(paths('BD_MANAGER')).toEqual(paths('BD'))
  })
})
