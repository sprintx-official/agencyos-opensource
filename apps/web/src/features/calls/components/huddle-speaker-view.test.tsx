// @vitest-environment jsdom

import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { HuddleSpeakerView } from './huddle-speaker-view'

const person = (identity: string, name: string) => ({
  identity,
  name,
  isSpeaking: false,
  micOn: true,
  camOn: false,
})

const render = (count: number) =>
  renderToStaticMarkup(
    <HuddleSpeakerView
      participants={[
        person('a', 'Ali Kerr'),
        person('b', 'Sara Malik'),
        person('c', 'Omar Ali'),
      ].slice(0, count)}
      ghosts={[]}
      activeSpeakerId="b"
      pinnedParticipants={new Set()}
      isAdmin={false}
      huddleId="huddle-1"
    />,
  )

describe('HuddleSpeakerView', () => {
  it('shows the speaker big with the rest in a row of small tiles', () => {
    const html = render(3)
    expect(html).toContain('object-contain')
    expect(html.match(/Click to show big/g)).toHaveLength(2)
  })

  it('shows nobody in the row when only one person is in the call', () => {
    expect(render(1)).not.toContain('Click to show big')
  })
})
