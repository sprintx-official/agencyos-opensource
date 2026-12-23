import { describe, expect, it } from 'vitest'
import { getMeetingTabs } from './meeting-tabs'

describe('getMeetingTabs', () => {
  it('keeps schedules while removing the separate scheduled video tab', () => {
    const ownerTabs = getMeetingTabs('OWNER')

    expect(ownerTabs.map((tab) => tab.key)).toEqual([
      'all',
      'upcoming',
      'past',
      'transcripts',
      'videos',
      'schedules',
    ])
    expect(ownerTabs.map((tab) => tab.label)).not.toContain('Daily Team Meeting')
    expect(ownerTabs.map((tab) => tab.label)).toContain('Schedules')
  })

  it('keeps the schedules tab for HR users', () => {
    expect(getMeetingTabs('HR').map((tab) => tab.key)).toContain('schedules')
  })
})
