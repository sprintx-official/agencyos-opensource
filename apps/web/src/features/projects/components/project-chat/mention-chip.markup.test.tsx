// @vitest-environment jsdom

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { MessageMarkdown } from './message-markdown'

const user = { id: 'u1', firstName: 'Sam', lastName: 'Ash', avatarUrl: null }

describe('a mention inside a chat paragraph', () => {
  it('renders no block element inside the <p>', () => {
    const container = document.createElement('div')
    container.innerHTML = renderToStaticMarkup(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <MessageMarkdown
            content="@Sam Ash can you check this?"
            mentions={{ userIds: ['u1'], everyone: false, here: false }}
            members={[{ user, isOnline: true }]}
          />
        </MemoryRouter>
      </QueryClientProvider>,
    )
    expect(container.querySelector('p [role="button"]')).not.toBeNull()
    expect(container.querySelector('p div')).toBeNull()
  })
})
