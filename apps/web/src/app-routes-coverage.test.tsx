// @vitest-environment jsdom

import { createRoutesFromElements, matchRoutes, Route } from 'react-router'
import { describe, expect, it } from 'vitest'
import { navItems, adminItems } from './shared/components/sidebar-nav-items'
import { salesRoutes } from './app-sales-routes'
import { hrRoutes } from './app-hr-routes'
import { workRoutes } from './app-work-routes'

const routes = createRoutesFromElements(
  <Route>
    <Route path="/" element={null} />
    {salesRoutes()}
    {hrRoutes()}
    {workRoutes()}
  </Route>,
)

const MODAL_ONLY_PATHS = new Set(['/import'])

describe('app routes', () => {
  it('defines a route for every sidebar destination', () => {
    const unmatched = [...navItems, ...adminItems]
      .map((item) => item.path)
      .filter((path) => !MODAL_ONLY_PATHS.has(path) && !matchRoutes(routes, path))

    expect(unmatched).toEqual([])
  })
})
