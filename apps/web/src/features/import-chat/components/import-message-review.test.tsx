// @vitest-environment jsdom
import { act, type ReactNode, useReducer } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ImportMessageReview } from './import-message-review'
import { importReducer, initialState, type ParsedMessageWithDup } from '../types'

const state = vi.hoisted(() => ({ hidden: false }))
vi.mock('@/shared/components/money', () => ({
  Mask: ({ children }: { children: ReactNode }) => <>{children}</>,
  useHideFinance: () => state.hidden,
}))
vi.mock('@/shared/components/select-menu', () => ({ SelectMenu: () => null }))
let root: Root
let container: HTMLDivElement
const base: ParsedMessageWithDup = {
  senderName: 'Client',
  senderType: 'EXTERNAL',
  messageType: 'TEXT',
  confidence: 'HIGH',
  platform: 'FIVERR',
  content: 'Build login. Pay £600.',
  sentAt: '2026-10-22T00:00:00Z',
  agentReview: {
    approved: false,
    detectionStatus: 'complete',
    redactions: [{ start: 13, end: 22 }],
  },
}
async function mount() {
  function Harness() {
    const [value, dispatch] = useReducer(importReducer, {
      ...initialState,
      messages: [
        base,
        {
          ...base,
          content: 'Ship Friday.',
          agentReview: { approved: false, detectionStatus: 'complete', redactions: [] },
        },
        { ...base, _duplicate: true },
        { ...base, systemCardType: 'CUSTOM_OFFER' },
        { ...base, content: '' },
      ],
    })
    return (
      <>
        <ImportMessageReview
          state={value}
          dispatch={dispatch}
          participants={['Client']}
          firstNewIdx={0}
        />
        <output>{JSON.stringify(value.messages.map((m) => m.agentReview))}</output>
      </>
    )
  }
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
  await act(() => root.render(<Harness />))
}
afterEach(async () => {
  if (root) await act(() => root.unmount())
  container?.remove()
  state.hidden = false
})
describe('expanded import review', () => {
  it('approves selected new text while keeping redactions and excluding duplicates and offers', async () => {
    await mount()
    const selectAll = container.querySelector<HTMLInputElement>(
      'input[aria-label="Select all new text messages"]',
    )!
    expect(selectAll).toBeTruthy()
    await act(() => selectAll.click())
    const approve = [...container.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('Approve selected (2)'),
    )!
    expect(approve).toBeTruthy()
    await act(() => approve.click())
    const reviews = JSON.parse(container.querySelector('output')!.textContent!)
    expect(reviews.map((r: { approved: boolean }) => r.approved)).toEqual([
      true,
      true,
      false,
      false,
      false,
    ])
    expect(reviews[0].redactions).toEqual([{ start: 13, end: 22 }])
    expect(container.querySelectorAll('details')).toHaveLength(0)
  })
  it('disables bulk approval while financial details are hidden', async () => {
    state.hidden = true
    await mount()
    expect(
      container.querySelector<HTMLInputElement>('input[aria-label="Select all new text messages"]')
        ?.disabled,
    ).toBe(true)
  })
})
