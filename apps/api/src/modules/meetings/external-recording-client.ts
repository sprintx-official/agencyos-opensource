import { z } from 'zod'

const providerBotSchema = z.object({
  id: z.string().regex(/^bot_[a-zA-Z0-9]+$/),
  state: z.string().min(1).max(100),
  recording_state: z
    .enum(['not_started', 'in_progress', 'complete', 'failed', 'paused'])
    .optional(),
})

export type ProviderBot = z.infer<typeof providerBotSchema>

export class ExternalRecordingError extends Error {
  constructor(
    public code: string,
    message: string,
    public status = 502,
  ) {
    super(message)
    this.name = 'ExternalRecordingError'
  }
}

export function externalRecordingEnabled() {
  return Boolean(
    process.env.ATTENDEE_API_URL &&
    process.env.ATTENDEE_API_KEY &&
    process.env.ATTENDEE_RECORDING_ORIGINS,
  )
}

export function getAttendeeClient() {
  if (!externalRecordingEnabled()) {
    throw new ExternalRecordingError(
      'RECORDER_DISABLED',
      'External meeting recording is not configured',
      503,
    )
  }
  return new AttendeeClient(process.env.ATTENDEE_API_URL!, process.env.ATTENDEE_API_KEY!)
}

export class AttendeeClient {
  private baseUrl: string

  constructor(
    baseUrl: string,
    private apiKey: string,
  ) {
    const url = new URL(baseUrl)
    if (
      !['http:', 'https:'].includes(url.protocol) ||
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      url.pathname !== '/'
    ) {
      throw new ExternalRecordingError(
        'RECORDER_CONFIG',
        'Recording service URL must be an HTTP(S) origin',
        503,
      )
    }
    this.baseUrl = url.origin
  }

  private async request(path: string, method = 'GET', body?: unknown): Promise<unknown> {
    let response: Response
    try {
      response = await fetch(`${this.baseUrl}/api/v1/${path}`, {
        method,
        headers: { Authorization: `Token ${this.apiKey}`, 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(20_000),
        redirect: 'error',
      })
    } catch {
      throw new ExternalRecordingError(
        'RECORDER_UNAVAILABLE',
        'Recording service could not be reached',
      )
    }
    if (!response.ok) {
      await response.body?.cancel()
      throw new ExternalRecordingError(
        'RECORDER_RESPONSE',
        `Recording service request failed (${response.status})`,
      )
    }
    try {
      return await response.json()
    } catch {
      throw new ExternalRecordingError('RECORDER_RESPONSE', 'Invalid recording service response')
    }
  }

  private parseBot(value: unknown) {
    const parsed = providerBotSchema.safeParse(value)
    if (!parsed.success)
      throw new ExternalRecordingError('RECORDER_RESPONSE', 'Invalid recording service response')
    return parsed.data
  }

  async createBot(attemptId: string, meetingUrl: string, botName: string) {
    return this.parseBot(
      await this.request('bots', 'POST', {
        meeting_url: meetingUrl,
        bot_name: botName,
        deduplication_key: `agencyos:${attemptId}`,
        metadata: { agencyos_attempt_id: attemptId },
        recording_settings: {
          format: 'mp4',
          view:
            new URL(meetingUrl).hostname === 'meet.google.com' ? 'gallery_view' : 'speaker_view',
          resolution: '720p',
        },
        transcription_settings: { meeting_closed_captions: {} },
        zoom_settings: { sdk: 'web' },
        automatic_leave_settings: {
          waiting_room_timeout_seconds: 900,
          only_participant_in_meeting_timeout_seconds: 60,
          max_uptime_seconds: 21600,
        },
      }),
    )
  }

  async findBot(attemptId: string) {
    const result = await this.request(
      `bots?deduplication_key=${encodeURIComponent(`agencyos:${attemptId}`)}`,
    )
    const parsed = z.object({ results: z.array(providerBotSchema).max(100) }).safeParse(result)
    if (!parsed.success)
      throw new ExternalRecordingError('RECORDER_RESPONSE', 'Invalid recording service response')
    if (parsed.data.results.length > 1)
      throw new ExternalRecordingError(
        'RECORDER_DUPLICATE',
        'Multiple recording bots exist for this attempt',
      )
    return parsed.data.results[0] ?? null
  }

  async getBot(botId: string) {
    return this.parseBot(await this.request(`bots/${encodeURIComponent(botId)}`))
  }

  async leaveBot(botId: string) {
    return this.parseBot(await this.request(`bots/${encodeURIComponent(botId)}/leave`, 'POST'))
  }

  async getRecording(botId: string) {
    const value = await this.request(`bots/${encodeURIComponent(botId)}/recording`)
    const parsed = z
      .object({ url: z.string().url().max(16384), start_timestamp_ms: z.number().optional() })
      .safeParse(value)
    if (!parsed.success)
      throw new ExternalRecordingError('RECORDER_RESPONSE', 'Invalid recording service response')
    return parsed.data
  }
}
