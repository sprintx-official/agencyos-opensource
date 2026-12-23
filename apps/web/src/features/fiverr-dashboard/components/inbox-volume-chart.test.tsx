import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { InboxVolumeChart } from './inbox-volume-chart'

describe('InboxVolumeChart', () => {
  it('explains when the selected range has no first-contacted Fiverr conversations', () => {
    const markup = renderToStaticMarkup(
      <InboxVolumeChart loading={false} data={{ points: [{ date: '2030-01-01', count: 0 }] }} />,
    )

    expect(markup).toContain('Inbox Volume')
    expect(markup).toContain('No Fiverr conversations were first contacted in this range.')
  })
})
