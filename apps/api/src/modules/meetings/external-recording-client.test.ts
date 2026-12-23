import { createServer, type Server } from 'node:http'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { AttendeeClient } from './external-recording-client'

let server: Server
let baseUrl: string
let requests: Array<{ method?: string; path?: string; token?: string; body: unknown }>
let status = 200
let payload: unknown
let location: string | undefined

beforeEach(async () => {
  requests = []
  status = 200
  payload = { id: 'bot_test', state: 'joining', recording_state: 'not_started' }
  location = undefined
  server = createServer(async (req, res) => {
    let body = ''
    for await (const chunk of req) body += chunk
    requests.push({
      method: req.method,
      path: req.url,
      token: req.headers.authorization,
      body: body ? JSON.parse(body) : null,
    })
    res.writeHead(status, {
      'Content-Type': 'application/json',
      ...(location ? { Location: location } : {}),
    })
    res.end(JSON.stringify(payload))
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const address = server.address()
  if (!address || typeof address === 'string') throw new Error('Missing test address')
  baseUrl = `http://127.0.0.1:${address.port}`
})

afterEach(async () => {
  await new Promise<void>((resolve, reject) =>
    server.close((error) => (error ? reject(error) : resolve())),
  )
})

describe('Attendee recording client', () => {
  it('creates MP4 bots with deduplication and no paid transcription defaults', async () => {
    const client = new AttendeeClient(baseUrl, 'test-key')
    await client.createBot('attempt-1', 'https://zoom.us/j/123456789', 'AgencyOS Recorder')
    expect(requests[0]).toEqual({
      method: 'POST',
      path: '/api/v1/bots',
      token: 'Token test-key',
      body: {
        meeting_url: 'https://zoom.us/j/123456789',
        bot_name: 'AgencyOS Recorder',
        deduplication_key: 'agencyos:attempt-1',
        metadata: { agencyos_attempt_id: 'attempt-1' },
        recording_settings: { format: 'mp4', view: 'speaker_view', resolution: '720p' },
        transcription_settings: { meeting_closed_captions: {} },
        zoom_settings: { sdk: 'web' },
        automatic_leave_settings: {
          waiting_room_timeout_seconds: 900,
          only_participant_in_meeting_timeout_seconds: 60,
          max_uptime_seconds: 21600,
        },
      },
    })
  })

  it('requests native participant tiles for Google Meet recordings', async () => {
    await new AttendeeClient(baseUrl, 'key').createBot(
      'meet-attempt',
      'https://meet.google.com/abc-defg-hij',
      'AgencyOS Recorder',
    )
    expect(requests[0].body).toMatchObject({
      recording_settings: { format: 'mp4', view: 'gallery_view', resolution: '720p' },
    })
  })

  it('recovers the same attempt using the provider deduplication filter', async () => {
    payload = { results: [{ id: 'bot_recovered', state: 'ended', recording_state: 'complete' }] }
    const bot = await new AttendeeClient(baseUrl, 'key').findBot('attempt-1')
    expect(bot?.id).toBe('bot_recovered')
    expect(requests[0].path).toBe('/api/v1/bots?deduplication_key=agencyos%3Aattempt-1')
  })

  it('does not follow provider redirects with the API token', async () => {
    status = 302
    location = `${baseUrl}/redirected`
    await expect(new AttendeeClient(baseUrl, 'secret').getBot('bot_test')).rejects.toThrow()
    expect(requests).toHaveLength(1)
  })

  it('rejects invalid provider bot identities', async () => {
    payload = { id: '../other', state: 'joining' }
    await expect(new AttendeeClient(baseUrl, 'key').getBot('bot_test')).rejects.toThrow(
      'Invalid recording service response',
    )
  })

  it('does not expose provider error bodies containing credentials', async () => {
    status = 500
    payload = { detail: 'secret-token https://private-meeting/?pwd=secret' }
    await expect(new AttendeeClient(baseUrl, 'key').getBot('bot_test')).rejects.toThrow(
      'Recording service request failed (500)',
    )
  })
})
