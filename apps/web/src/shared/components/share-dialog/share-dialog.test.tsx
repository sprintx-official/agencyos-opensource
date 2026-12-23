// @vitest-environment jsdom
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { act } from 'react'
import { ShareDialog } from './share-dialog'
import {
  candidateRows,
  candidates,
  levels,
  noop,
  panel,
  people,
  pickLevel,
  render,
  removeDialogs,
  restorePopoverApi,
  stubPopoverApi,
  toggle,
  typeSearch,
} from './share-dialog-test-utils'
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

beforeAll(stubPopoverApi)
afterAll(restorePopoverApi)
afterEach(removeDialogs)

describe('ShareDialog', () => {
  it('shows only people with access when not searching', () => {
    const { unmount } = render(
      <ShareDialog
        open
        onClose={noop}
        title="Share"
        people={people}
        candidates={candidates}
        onAdd={noop}
        onRemove={noop}
      />,
    )
    expect(candidateRows()).toHaveLength(2)
    expect(panel()?.textContent).toContain('Henry Brooks')
    expect(panel()?.textContent).toContain('People with access2')
    expect(panel()?.textContent).not.toContain('Zara Kerr')
    expect(toggle('Remove Henry Brooks')?.getAttribute('aria-checked')).toBe('true')
    unmount()
  })

  it('shows the whole active workspace when the search field is clicked', () => {
    const { unmount } = render(
      <ShareDialog
        open
        onClose={noop}
        title="Share"
        people={people}
        candidates={candidates}
        onAdd={noop}
        onRemove={noop}
      />,
    )
    const input = panel()?.querySelector('input[aria-label="Search people"]') as HTMLInputElement
    act(() => input.click())
    expect(candidateRows()).toHaveLength(3)
    expect(panel()?.textContent).toContain('Zara Kerr')
    expect(panel()?.textContent).not.toContain('Inactive User')
    unmount()
  })

  it('searches workspace people and shows their access state', () => {
    const { unmount } = render(
      <ShareDialog
        open
        onClose={noop}
        title="Share"
        people={people}
        candidates={candidates}
        onAdd={noop}
        onRemove={noop}
      />,
    )
    typeSearch('zara')
    expect(candidateRows()).toHaveLength(1)
    expect(toggle('Add Zara Kerr')?.getAttribute('aria-checked')).toBe('false')
    unmount()
  })

  it('excludes inactive users from a workspace search', () => {
    const { unmount } = render(
      <ShareDialog
        open
        onClose={noop}
        title="Share"
        people={people}
        candidates={candidates}
        onAdd={noop}
        onRemove={noop}
      />,
    )
    typeSearch('inactive')
    expect(candidateRows()).toHaveLength(0)
    expect(panel()?.textContent).toContain('No people found')
    unmount()
  })

  it('adds a person with the selected level when toggled on', () => {
    const onAdd = vi.fn()
    const { unmount } = render(
      <ShareDialog
        open
        onClose={noop}
        title="Share"
        people={[]}
        levels={levels}
        candidates={[candidates[0]]}
        onAdd={onAdd}
        onRemove={noop}
      />,
    )
    typeSearch('zara')
    pickLevel('Zara Kerr', 'Edit')
    act(() => toggle('Add Zara Kerr')?.click())
    expect(onAdd).toHaveBeenCalledWith('u3', 'EDIT')
    unmount()
  })

  it('updates and removes an existing person', () => {
    const onUpdateLevel = vi.fn()
    const onRemove = vi.fn()
    const { unmount } = render(
      <ShareDialog
        open
        onClose={noop}
        title="Share"
        people={people}
        levels={levels}
        candidates={candidates}
        onAdd={noop}
        onUpdateLevel={onUpdateLevel}
        onRemove={onRemove}
      />,
    )
    pickLevel('Henry Brooks', 'View')
    expect(onUpdateLevel).toHaveBeenCalledWith('u1', 'VIEW')
    act(() => toggle('Remove Henry Brooks')?.click())
    expect(onRemove).toHaveBeenCalledWith('u1')
    unmount()
  })

  it('disables the toggle for locked people', () => {
    const onRemove = vi.fn()
    const { unmount } = render(
      <ShareDialog
        open
        onClose={noop}
        title="Share"
        people={people}
        candidates={candidates}
        onAdd={noop}
        onRemove={onRemove}
      />,
    )
    const locked = toggle('Remove Adam Malik')
    expect(locked?.getAttribute('aria-checked')).toBe('true')
    expect(locked?.getAttribute('aria-disabled')).toBe('true')
    act(() => locked?.click())
    expect(onRemove).not.toHaveBeenCalled()
    unmount()
  })

  it('toggles the public link and copies its url', () => {
    const onToggle = vi.fn()
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.assign(navigator, { clipboard: { writeText } })
    const { unmount } = render(
      <ShareDialog
        open
        onClose={noop}
        title="Share"
        people={[]}
        candidates={[]}
        onAdd={noop}
        onRemove={noop}
        publicLink={{ enabled: true, url: 'https://os.example.com/docs/public/abc', onToggle }}
      />,
    )
    const urlInput = panel()?.querySelector('input[readonly]') as HTMLInputElement
    expect(urlInput.value).toBe('https://os.example.com/docs/public/abc')
    act(() =>
      (panel()?.querySelector('[aria-label="Disable public link"]') as HTMLButtonElement)?.click(),
    )
    expect(onToggle).toHaveBeenCalledWith(false)
    const copy = [...(panel()?.querySelectorAll('button') ?? [])].find(
      (b) => b.textContent === 'Copy link',
    )
    act(() => copy?.click())
    expect(writeText).toHaveBeenCalledWith('https://os.example.com/docs/public/abc')
    unmount()
  })
  it('flips the toggle immediately and reverts when the add fails', async () => {
    let reject: (err: Error) => void = noop
    const onAdd = vi.fn(() => new Promise((_, r) => (reject = r)))
    const { unmount } = render(
      <ShareDialog
        open
        onClose={noop}
        title="Share"
        people={[]}
        candidates={[candidates[0]]}
        onAdd={onAdd}
        onRemove={noop}
      />,
    )
    typeSearch('zara')
    act(() => toggle('Add Zara Kerr')?.click())
    expect(toggle('Remove Zara Kerr')?.getAttribute('aria-checked')).toBe('true')
    await act(async () => reject(new Error('nope')))
    expect(toggle('Add Zara Kerr')?.getAttribute('aria-checked')).toBe('false')
    unmount()
  })

  it('lists people with access first while browsing', () => {
    const { unmount } = render(
      <ShareDialog
        open
        onClose={noop}
        title="Share"
        people={people}
        candidates={candidates}
        onAdd={noop}
        onRemove={noop}
      />,
    )
    typeSearch('a')
    const names = [...candidateRows()].map((row) => row.textContent)
    expect(names.at(-1)).toContain('Zara Kerr')
    unmount()
  })

  it('leaves search mode on Escape without closing the dialog', () => {
    const onClose = vi.fn()
    const { unmount } = render(
      <ShareDialog
        open
        onClose={onClose}
        title="Share"
        people={people}
        candidates={candidates}
        onAdd={noop}
        onRemove={noop}
      />,
    )
    typeSearch('zara')
    const input = panel()?.querySelector('input[aria-label="Search people"]') as HTMLInputElement
    act(() => {
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    })
    expect(onClose).not.toHaveBeenCalled()
    expect(input.value).toBe('')
    expect(panel()?.textContent).toContain('People with access')
    unmount()
  })

  it('shows a loading skeleton instead of an empty state', () => {
    const { unmount } = render(
      <ShareDialog
        open
        loading
        onClose={noop}
        title="Share"
        people={[]}
        candidates={[]}
        onAdd={noop}
        onRemove={noop}
      />,
    )
    expect(panel()?.querySelector('[aria-busy="true"]')).not.toBeNull()
    expect(panel()?.textContent).not.toContain('No one has access yet')
    unmount()
  })
})
