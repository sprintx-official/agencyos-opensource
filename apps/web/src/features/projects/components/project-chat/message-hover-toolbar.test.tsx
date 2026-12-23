// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MessageHoverToolbar } from './message-hover-toolbar'

let container: HTMLDivElement | null = null
let root: Root | null = null

function render(props: Partial<Parameters<typeof MessageHoverToolbar>[0]> = {}) {
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => {
    root!.render(
      <MessageHoverToolbar
        messageId="message-1"
        isOwn={false}
        canDelete={false}
        onReply={() => {}}
        onQuote={() => {}}
        onToggleReaction={() => {}}
        onToggleEmojiPicker={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        {...props}
      />,
    )
  })
  return container
}

function clickByTitle(title: string) {
  const button = container?.querySelector<HTMLButtonElement>(`button[title="${title}"]`)
  if (!button) throw new Error(`no button titled "${title}"`)
  act(() => {
    button.click()
  })
}

afterEach(() => {
  act(() => root?.unmount())
  container?.remove()
  container = null
  root = null
})

describe('MessageHoverToolbar', () => {
  it('reacts with a thumbs up in one click', () => {
    const onToggleReaction = vi.fn()
    render({ onToggleReaction })
    clickByTitle('React with thumbs up')
    expect(onToggleReaction).toHaveBeenCalledWith('message-1', '\u{1F44D}')
  })

  it('reacts with a tick in one click', () => {
    const onToggleReaction = vi.fn()
    render({ onToggleReaction })
    clickByTitle('React with tick')
    expect(onToggleReaction).toHaveBeenCalledWith('message-1', '\u{2705}')
  })

  it('offers quoting and threading as separate actions', () => {
    const onQuote = vi.fn()
    const onReply = vi.fn()
    render({ onQuote, onReply })
    clickByTitle('Quote in reply')
    clickByTitle('Reply in thread')
    expect(onQuote).toHaveBeenCalledWith('message-1')
    expect(onReply).toHaveBeenCalledWith('message-1')
  })
})
