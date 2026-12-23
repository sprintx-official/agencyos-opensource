import { describe, expect, it } from 'vitest'
import {
  getMeetingRecordingFileValidationError,
  getMeetingRecordingUrlQueryKey,
  getCompletedMeetingRecordingViewState,
} from './meeting-recording-state'
import { normalizeMeetingRecordingMimeType } from '../meeting-recording-mime'

describe('getMeetingRecordingUrlQueryKey', () => {
  it('separates cached playback URLs when a meeting recording is replaced', () => {
    expect(getMeetingRecordingUrlQueryKey('meeting-1', 'recordings/old.mp4')).toEqual([
      'meeting-recording-url',
      'meeting-1',
      'recordings/old.mp4',
    ])
    expect(getMeetingRecordingUrlQueryKey('meeting-1', 'recordings/new.mp4')).toEqual([
      'meeting-recording-url',
      'meeting-1',
      'recordings/new.mp4',
    ])
  })
})

describe('getMeetingRecordingFileValidationError', () => {
  it('normalizes browser audio MIME parameters before upload validation', () => {
    expect(normalizeMeetingRecordingMimeType('audio/webm;codecs=opus')).toBe('audio/webm')
    expect(
      getMeetingRecordingFileValidationError({
        type: 'audio/webm;codecs=opus',
        size: 1024,
      }),
    ).toBeNull()
  })

  it('allows supported recording video files within the upload limit', () => {
    expect(
      getMeetingRecordingFileValidationError({
        type: 'video/mp4',
        size: 50 * 1024 * 1024 * 1024,
      }),
    ).toBeNull()
    expect(
      getMeetingRecordingFileValidationError({
        type: 'video/webm',
        size: 1024,
      }),
    ).toBeNull()
  })

  it('rejects non-video recordings before upload starts', () => {
    expect(
      getMeetingRecordingFileValidationError({
        type: 'application/pdf',
        size: 1024,
      }),
    ).toBe('Only MP4, WebM, MOV, AVI, MKV, or audio recordings can be uploaded')
  })

  it('rejects oversized recordings before upload starts', () => {
    expect(
      getMeetingRecordingFileValidationError({
        type: 'video/mp4',
        size: 50 * 1024 * 1024 * 1024 + 1,
      }),
    ).toBe('Recording exceeds the 50 GB size limit')
  })

  it('rejects empty recordings before upload starts', () => {
    expect(
      getMeetingRecordingFileValidationError({
        type: 'video/mp4',
        size: 0,
      }),
    ).toBe('Recording file is empty')
  })
})

describe('getCompletedMeetingRecordingViewState', () => {
  it('shows the player when a completed meeting recording has a playback URL', () => {
    expect(
      getCompletedMeetingRecordingViewState({
        hasRecording: true,
        recordingUrl: 'https://example.com/meeting.mp4',
        isUrlLoading: false,
        isUrlError: false,
      }),
    ).toBe('player')
  })

  it('distinguishes unavailable existing recordings from missing recordings', () => {
    expect(
      getCompletedMeetingRecordingViewState({
        hasRecording: true,
        recordingUrl: undefined,
        isUrlLoading: false,
        isUrlError: true,
      }),
    ).toBe('unavailable-existing')

    expect(
      getCompletedMeetingRecordingViewState({
        hasRecording: false,
        recordingUrl: undefined,
        isUrlLoading: false,
        isUrlError: false,
      }),
    ).toBe('missing')
  })

  it('does not show the player when the playback URL is blank', () => {
    expect(
      getCompletedMeetingRecordingViewState({
        hasRecording: true,
        recordingUrl: '   ',
        isUrlLoading: false,
        isUrlError: false,
      }),
    ).toBe('unavailable-existing')
  })

  it('keeps existing recordings in a loading state while the playback URL is loading', () => {
    expect(
      getCompletedMeetingRecordingViewState({
        hasRecording: true,
        recordingUrl: undefined,
        isUrlLoading: true,
        isUrlError: false,
      }),
    ).toBe('loading-existing')
  })
})
