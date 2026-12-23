import { afterEach, describe, expect, it, vi } from 'vitest'
import { CareersEmailClient, CareersEmailClientError } from '../careers-email.client'

const config = {
  tenantId: 'tenant-id',
  clientId: 'client-id',
  clientSecret: 'client-secret',
  mailbox: 'careers@example.com',
}

function jsonResponse(value: unknown, status = 200): Response {
  return new Response(JSON.stringify(value), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

function tokenResponse(token = 'access-token', expiresIn = 3600): Response {
  return jsonResponse({ access_token: token, expires_in: expiresIn })
}

describe('CareersEmailClient', () => {
  afterEach(() => vi.restoreAllMocks())

  it('uses client credentials and reuses a non-expired access token', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(tokenResponse())
      .mockResolvedValueOnce(jsonResponse({ value: [] }))
      .mockResolvedValueOnce(jsonResponse({ value: [] }))
    const client = new CareersEmailClient(config, fetchMock, () => 1_000_000)

    await client.listMessagesSince(new Date('2026-07-28T12:00:00.000Z'))
    await client.listMessagesSince(new Date('2026-07-29T12:00:00.000Z'))

    expect(fetchMock).toHaveBeenCalledTimes(3)
    const [tokenUrl, tokenInit] = fetchMock.mock.calls[0]!
    expect(tokenUrl).toBe('https://login.microsoftonline.com/tenant-id/oauth2/v2.0/token')
    const tokenBody = tokenInit?.body as URLSearchParams
    expect(tokenBody.get('grant_type')).toBe('client_credentials')
    expect(tokenBody.get('scope')).toBe('https://graph.microsoft.com/.default')
    expect(tokenBody.get('client_id')).toBe('client-id')
    expect(tokenBody.get('client_secret')).toBe('client-secret')
  })

  it('refreshes the access token inside the expiry safety window', async () => {
    let now = 1_000_000
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(tokenResponse('first-token', 120))
      .mockResolvedValueOnce(jsonResponse({ value: [] }))
      .mockResolvedValueOnce(tokenResponse('second-token', 120))
      .mockResolvedValueOnce(jsonResponse({ value: [] }))
    const client = new CareersEmailClient(config, fetchMock, () => now)

    await client.listMessagesSince(new Date())
    now += 61_000
    await client.listMessagesSince(new Date())

    const secondListHeaders = new Headers(fetchMock.mock.calls[3]?.[1]?.headers)
    expect(secondListHeaders.get('authorization')).toBe('Bearer second-token')
  })

  it('follows trusted Graph pagination and asks for immutable IDs', async () => {
    const nextLink = 'https://graph.microsoft.com/v1.0/users/careers/messages?$skiptoken=next'
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(tokenResponse())
      .mockResolvedValueOnce(
        jsonResponse({ value: [{ id: 'message-1' }], '@odata.nextLink': nextLink }),
      )
      .mockResolvedValueOnce(jsonResponse({ value: [{ id: 'message-2' }] }))
    const client = new CareersEmailClient(config, fetchMock)

    const result = await client.listMessagesSince(new Date('2026-07-28T12:00:00.000Z'))

    expect(result.map((message) => message.id)).toEqual(['message-1', 'message-2'])
    expect(fetchMock.mock.calls[2]?.[0]).toBe(nextLink)
    const listHeaders = new Headers(fetchMock.mock.calls[1]?.[1]?.headers)
    expect(listHeaders.get('Prefer')).toContain('IdType="ImmutableId"')
  })

  it('requests plain-text message details and URL-encodes opaque IDs', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(tokenResponse())
      .mockResolvedValueOnce(jsonResponse({ id: 'message/id', attachments: [] }))
    const client = new CareersEmailClient(config, fetchMock)

    await client.getMessage('message/id')

    expect(String(fetchMock.mock.calls[1]?.[0])).toContain('/messages/message%2Fid?')
    const headers = new Headers(fetchMock.mock.calls[1]?.[1]?.headers)
    expect(headers.get('Prefer')).toContain('outlook.body-content-type="text"')
  })

  it('downloads attachment bytes without returning a Graph URL', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(tokenResponse())
      .mockResolvedValueOnce(new Response('resume-bytes'))
    const client = new CareersEmailClient(config, fetchMock)

    const bytes = await client.downloadAttachment('message/id', 'attachment/id')

    expect(bytes.toString()).toBe('resume-bytes')
    expect(String(fetchMock.mock.calls[1]?.[0])).toContain(
      '/messages/message%2Fid/attachments/attachment%2Fid/$value',
    )
  })

  it('rejects untrusted pagination links and redacts Graph response bodies', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(tokenResponse('top-secret'))
      .mockResolvedValueOnce(
        jsonResponse({ value: [], '@odata.nextLink': 'https://attacker.example/steal' }),
      )
    const client = new CareersEmailClient(config, fetchMock)

    await expect(client.listMessagesSince(new Date())).rejects.toMatchObject({
      code: 'INVALID_GRAPH_RESPONSE',
    })
    expect(fetchMock).toHaveBeenCalledTimes(2)

    const failingFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(tokenResponse('top-secret'))
      .mockResolvedValueOnce(new Response('private mailbox body', { status: 503 }))
    const failingClient = new CareersEmailClient(config, failingFetch)
    const error = await failingClient.getMessage('message').catch((value) => value)

    expect(error).toBeInstanceOf(CareersEmailClientError)
    expect(error.message).not.toContain('private mailbox body')
    expect(error.message).not.toContain('top-secret')
  })
})
