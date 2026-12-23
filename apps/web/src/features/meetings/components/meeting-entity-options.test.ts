import { describe, expect, it } from 'vitest'
import {
  getMeetingClientOptions,
  getMeetingClientPatch,
  getMeetingProjectOptions,
  getMeetingProjectPatch,
} from './meeting-entity-options'

describe('meeting entity options', () => {
  it('keeps the edit meeting client and project visible when lookup data omits them', () => {
    const meeting = {
      accountId: 'account-1',
      projectId: 'project-1',
      account: { id: 'account-1', name: 'Acme' },
      project: { id: 'project-1', name: 'Website Relaunch' },
    }

    expect(getMeetingClientOptions([], meeting)).toEqual([
      { value: '', label: 'No client' },
      { value: 'account-1', label: 'Acme' },
    ])
    expect(getMeetingProjectOptions([], meeting)).toEqual([
      { value: '', label: 'No project' },
      { value: 'project-1', label: 'Website Relaunch' },
    ])
  })

  it('backfills the client when the chosen project exposes one', () => {
    expect(
      getMeetingProjectPatch('project-1', [
        { id: 'project-1', name: 'Website Relaunch', accountId: 'account-1' },
      ]),
    ).toEqual({ projectId: 'project-1', accountId: 'account-1' })
  })

  it('clears a project from another client when the client changes', () => {
    expect(
      getMeetingClientPatch('account-2', 'project-1', [
        { id: 'project-1', name: 'Website Relaunch', accountId: 'account-1' },
      ]),
    ).toEqual({ accountId: 'account-2', projectId: '' })
  })
})
