// @vitest-environment jsdom
import { act, type ReactNode, useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { AgentReviewInput } from '@agencyos/types'
vi.mock('@/shared/components/money', () => ({
  Mask: ({ children }: { children: ReactNode }) => <>{children}</>,
  useHideFinance: () => false,
}))
import { AgentReview } from './agent-review'

let root: Root
let container: HTMLDivElement
afterEach(async () => {
  if (root) await act(() => root.unmount())
  container?.remove()
})

async function mount(content: string, initial: AgentReviewInput, showPreview = true) {
  const changes: AgentReviewInput[] = []
  function Harness() {
    const [value, setValue] = useState(initial)
    return (
      <AgentReview
        showPreview={showPreview}
        content={content}
        value={value}
        onChange={(review) => {
          changes.push(review)
          setValue(review)
        }}
      />
    )
  }
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
  await act(() => root.render(<Harness />))
  return changes
}

async function click(label: string) {
  const button = [...container.querySelectorAll('button')].find((item) =>
    item.textContent?.includes(label),
  )!
  expect(button).toBeTruthy()
  await act(() => button.click())
}

describe('import commercial review', () => {
  it('marks a selected mixed-message clause without losing Unicode or useful requirements', async () => {
    const content = '🚀 Build login. Client pays $50. Ship Friday.'
    const changes = await mount(content, {
      redactions: [],
      approved: false,
      detectionStatus: 'complete',
    })
    const paragraph = container.querySelector('p')!
    const text = paragraph.querySelector('span')!.firstChild!
    const range = document.createRange()
    range.setStart(text, content.indexOf('Client'))
    range.setEnd(text, content.indexOf(' Ship'))
    const selection = window.getSelection()!
    selection.removeAllRanges()
    selection.addRange(range)
    await act(() => paragraph.dispatchEvent(new MouseEvent('mouseup', { bubbles: true })))
    await click('Hide selected text')
    expect(changes.at(-1)?.redactions).toEqual([{ start: 15, end: 31 }])
    expect(container.querySelector('details p')?.textContent).toBe(
      '🚀 Build login. [Commercial details removed.] Ship Friday.',
    )
    expect(changes.at(-1)?.approved).toBe(false)
    await click('approve agent preview')
    expect(changes.at(-1)?.approved).toBe(true)
  })

  it('revokes approval when a highlight changes and does not auto-approve AI-clean messages', async () => {
    const changes = await mount('Build login. Pay $50.', {
      redactions: [{ start: 13, end: 21 }],
      approved: true,
      detectionStatus: 'complete',
    })
    await click('Redaction 1')
    expect(changes.at(-1)).toMatchObject({ approved: false, redactions: [] })
    expect(container.textContent).toContain('Blocked from agents until reviewed')
    await click('Hide entire message')
    expect(container.querySelector('details p')?.textContent).toBe('[Commercial details removed.]')
  })
  it('keeps compact review actions out of the way until editing is requested', async () => {
    const changes = await mount(
      'Build login. Pay £50.',
      {
        approved: true,
        detectionStatus: 'complete',
        redactions: [{ start: 13, end: 21 }],
      },
      false,
    )
    expect(
      [...container.querySelectorAll('button')].some((b) =>
        b.textContent?.includes('Hide entire message'),
      ),
    ).toBe(false)
    await click('Edit hidden text')
    await click('Redaction 1')
    expect(changes.at(-1)).toMatchObject({ approved: false, redactions: [] })
    expect(container.querySelectorAll('details')).toHaveLength(0)
  })
})
