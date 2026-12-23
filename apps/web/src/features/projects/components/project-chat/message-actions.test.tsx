// @vitest-environment jsdom

import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { MessageActions } from './message-actions'

vi.mock('@/shared/hooks/use-clamp-to-viewport', () => ({
  useClampToViewport: () => null,
}))

function renderActions(
  onCopyImage?: () => void,
  onConvertToTask?: () => void,
  onSetReminder?: () => void,
  onCopyMessage?: () => void,
) {
  return renderToStaticMarkup(
    <MessageActions
      messageId="message-1"
      isOwn={false}
      canDelete={false}
      position={{ x: 100, y: 100 }}
      onCopyMessage={onCopyMessage}
      onCopyImage={onCopyImage}
      onConvertToTask={onConvertToTask}
      onSetReminder={onSetReminder}
      onReply={() => {}}
      onToggleEmojiPicker={() => {}}
      onEdit={() => {}}
      onDelete={() => {}}
      onClose={() => {}}
    />,
  )
}

describe('MessageActions', () => {
  it('shows Copy image when the right-clicked target is an image', () => {
    expect(renderActions(() => {})).toContain('Copy image')
  })

  it('hides Copy image when the right-clicked target is not an image', () => {
    expect(renderActions()).not.toContain('Copy image')
  })

  it('shows Copy message only when complete-message copying is available', () => {
    expect(renderActions(undefined, undefined, undefined, () => {})).toContain('Copy message')
    expect(renderActions()).not.toContain('Copy message')
  })

  it('shows Convert to task only when conversion is available', () => {
    expect(renderActions(undefined, () => {})).toContain('Convert to task')
    expect(renderActions()).not.toContain('Convert to task')
  })

  it('shows Set reminder only when reminder creation is available', () => {
    expect(renderActions(undefined, undefined, () => {})).toContain('Set reminder')
    expect(renderActions()).not.toContain('Set reminder')
  })
})
