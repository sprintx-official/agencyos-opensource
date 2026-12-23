// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from 'vitest'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { useAuthStore } from '@/shared/lib/auth'
import type { DashboardStats } from '../types'
import { FiverrLeadsPanel } from './fiverr-leads-panel'

const items = [
  { id: 'lead-1', title: 'Enterprise redesign', budget: '4200', status: 'PURSUING' },
  { id: 'lead-2', title: 'Marketplace build', budget: '1800', status: 'IN_PROGRESS' },
  { id: 'lead-3', title: 'Landing page', budget: '650', status: 'NEW' },
  { id: 'lead-4', title: 'Budget pending', budget: null, status: 'NEW' },
] satisfies DashboardStats['fiverrLeads']

const noop = () => undefined

function render(ui: React.ReactElement) {
  const container = document.createElement('div')
  const root = createRoot(container)
  act(() => root.render(ui))
  return { container, unmount: () => act(() => root.unmount()) }
}

afterEach(() => {
  useAuthStore.setState({ user: null })
})

describe('FiverrLeadsPanel', () => {
  it('renders lead title, amount, and readable status', () => {
    const html = renderToStaticMarkup(<FiverrLeadsPanel items={items} onOpen={noop} />)

    expect(html).toContain('Fiverr Leads')
    expect(html.indexOf('Enterprise redesign')).toBeLessThan(html.indexOf('Landing page'))
    expect(html).toContain('$4,200')
    expect(html).toContain('Pursuing')
    expect(html).toContain('In Progress')
    expect(html).toContain('New')
    expect(html).toContain('Budget pending')
    expect(html).toContain('>—<')
  })

  it('renders the empty state', () => {
    const html = renderToStaticMarkup(<FiverrLeadsPanel items={[]} onOpen={noop} />)

    expect(html).toContain('No active Fiverr leads')
  })

  it('masks lead amounts when finance is hidden', () => {
    useAuthStore.setState({ user: { hideFinance: true } as never })

    const { container, unmount } = render(
      <FiverrLeadsPanel items={items.slice(0, 1)} onOpen={noop} />,
    )

    expect(container.innerHTML).toContain('••••••')
    expect(container.innerHTML).not.toContain('$4,200')
    unmount()
  })

  it('opens the selected opportunity', () => {
    const onOpen = vi.fn()
    const { container, unmount } = render(
      <FiverrLeadsPanel items={items.slice(0, 1)} onOpen={onOpen} />,
    )

    act(() => {
      container.querySelector('button')?.click()
    })

    expect(onOpen).toHaveBeenCalledWith('lead-1')
    unmount()
  })
})
