// @vitest-environment jsdom

import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ShiftPill } from './shift-pill'

const shift = {
  id: 'shift-bd2',
  name: 'BD2',
  startTime: '14:00',
  endTime: '23:00',
}

describe('ShiftPill', () => {
  it('shows only the shift name and moves the schedule to a tooltip in name-only mode', () => {
    const markup = renderToStaticMarkup(<ShiftPill shift={shift} nameOnly />)

    expect(markup).toContain('BD2')
    expect(markup).toContain('title="2:00 PM–11:00 PM"')
    expect(markup).not.toContain('<span class="text-muted">·</span>')
    expect(markup).not.toContain('tabular-nums')
  })

  it('keeps the schedule visible by default', () => {
    const markup = renderToStaticMarkup(<ShiftPill shift={shift} />)

    expect(markup).toContain('BD2')
    expect(markup).toContain('2:00 PM–11:00 PM')
    expect(markup).not.toContain('title=')
  })
})
