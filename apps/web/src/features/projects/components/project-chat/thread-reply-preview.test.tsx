import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ThreadReplyPreview } from './thread-reply-preview'

describe('main timeline thread reply preview', () => {
  it('links the reply to its parent thread', () => {
    const html = renderToStaticMarkup(
      <ThreadReplyPreview
        parentSenderName="Bilal Mir"
        parentPreviewText="Original client question"
        onOpen={() => undefined}
      />,
    )

    expect(html).toContain('Reply in thread')
    expect(html).toContain('Bilal Mir')
    expect(html).toContain('Original client question')
    expect(html).toContain('View thread')
  })
})
