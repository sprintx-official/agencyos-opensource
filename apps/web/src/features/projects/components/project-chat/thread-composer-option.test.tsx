import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import * as composer from './thread-main-chat-option'

describe('thread composer main chat option', () => {
  it('renders an unchecked opt-in control', () => {
    const ThreadMainChatOption = (
      composer as unknown as {
        ThreadMainChatOption?: (props: {
          checked: boolean
          onChange: (checked: boolean) => void
        }) => React.ReactNode
      }
    ).ThreadMainChatOption

    expect(ThreadMainChatOption).toBeTypeOf('function')
    if (!ThreadMainChatOption) return

    const html = renderToStaticMarkup(
      <ThreadMainChatOption checked={false} onChange={() => undefined} />,
    )
    expect(html).toContain('Also send to main chat')
    expect(html).not.toContain('checked=""')
  })
})
