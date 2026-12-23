import type { GraphFileAttachment } from './careers-email-attachments'

const GRAPH_ROOT = 'https://graph.microsoft.com/v1.0'
const IMMUTABLE_ID_PREFERENCE = 'IdType="ImmutableId"'

interface CareersEmailConfig {
  tenantId: string
  clientId: string
  clientSecret: string
  mailbox: string
}

interface GraphEmailAddress {
  name?: string | null
  address?: string | null
}

export interface GraphMessage {
  id: string
  subject?: string | null
  receivedDateTime?: string | null
  from?: { emailAddress?: GraphEmailAddress | null } | null
  body?: { contentType?: string | null; content?: string | null } | null
  attachments?: GraphFileAttachment[]
}

interface GraphPage<T> {
  value: T[]
  '@odata.nextLink'?: string
}

type CareersEmailClientErrorCode =
  | 'NOT_CONFIGURED'
  | 'TOKEN_REQUEST_FAILED'
  | 'GRAPH_REQUEST_FAILED'
  | 'INVALID_GRAPH_RESPONSE'

export class CareersEmailClientError extends Error {
  constructor(
    readonly code: CareersEmailClientErrorCode,
    message: string,
    readonly status?: number,
  ) {
    super(message)
    this.name = 'CareersEmailClientError'
  }
}

function envConfig(): CareersEmailConfig | null {
  const tenantId = process.env.MICROSOFT_TENANT_ID?.trim()
  const clientId = process.env.MICROSOFT_CLIENT_ID?.trim()
  const clientSecret = process.env.MICROSOFT_CLIENT_SECRET?.trim()
  const mailbox = process.env.MICROSOFT_CAREERS_MAILBOX?.trim()
  return tenantId && clientId && clientSecret && mailbox
    ? { tenantId, clientId, clientSecret, mailbox }
    : null
}

export function isCareersEmailConfigured(): boolean {
  return envConfig() !== null
}

export function careersEmailMailbox(): string | null {
  return envConfig()?.mailbox ?? null
}

export class CareersEmailClient {
  private accessToken: string | null = null
  private tokenExpiresAt = 0

  constructor(
    readonly config: CareersEmailConfig,
    private readonly fetchImpl: typeof fetch = fetch,
    private readonly now: () => number = Date.now,
  ) {}

  private async token(): Promise<string> {
    if (this.accessToken && this.tokenExpiresAt - 60_000 > this.now()) return this.accessToken

    const body = new URLSearchParams({
      client_id: this.config.clientId,
      client_secret: this.config.clientSecret,
      scope: 'https://graph.microsoft.com/.default',
      grant_type: 'client_credentials',
    })
    const response = await this.fetchImpl(
      `https://login.microsoftonline.com/${encodeURIComponent(this.config.tenantId)}/oauth2/v2.0/token`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body,
      },
    ).catch(() => null)
    if (!response?.ok) {
      throw new CareersEmailClientError(
        'TOKEN_REQUEST_FAILED',
        'Microsoft authentication failed',
        response?.status,
      )
    }

    const value = (await response.json().catch(() => null)) as {
      access_token?: unknown
      expires_in?: unknown
    } | null
    if (typeof value?.access_token !== 'string' || typeof value.expires_in !== 'number') {
      throw new CareersEmailClientError(
        'INVALID_GRAPH_RESPONSE',
        'Microsoft returned an invalid token response',
      )
    }
    this.accessToken = value.access_token
    this.tokenExpiresAt = this.now() + Math.max(0, value.expires_in) * 1000
    return value.access_token
  }

  private async request(url: string, prefer = IMMUTABLE_ID_PREFERENCE): Promise<Response> {
    const accessToken = await this.token()
    const response = await this.fetchImpl(url, {
      headers: { authorization: `Bearer ${accessToken}`, Prefer: prefer },
    }).catch(() => null)
    if (!response?.ok) {
      throw new CareersEmailClientError(
        'GRAPH_REQUEST_FAILED',
        'Microsoft Graph request failed',
        response?.status,
      )
    }
    return response
  }

  async listMessagesSince(since: Date): Promise<GraphMessage[]> {
    const mailbox = encodeURIComponent(this.config.mailbox)
    const params = new URLSearchParams({
      $filter: `receivedDateTime ge ${since.toISOString()} and hasAttachments eq true`,
      $select: 'id,subject,receivedDateTime,from,hasAttachments',
      $expand: 'attachments($select=id,name,contentType,size,isInline)',
      $top: '50',
    })
    let url = `${GRAPH_ROOT}/users/${mailbox}/mailFolders/inbox/messages?${params}`
    const messages: GraphMessage[] = []

    while (url) {
      if (!url.startsWith(`${GRAPH_ROOT}/`)) {
        throw new CareersEmailClientError(
          'INVALID_GRAPH_RESPONSE',
          'Microsoft returned an invalid pagination link',
        )
      }
      const response = await this.request(url)
      const page = (await response.json().catch(() => null)) as GraphPage<GraphMessage> | null
      if (!page || !Array.isArray(page.value)) {
        throw new CareersEmailClientError(
          'INVALID_GRAPH_RESPONSE',
          'Microsoft returned an invalid message list',
        )
      }
      messages.push(...page.value)
      url = page['@odata.nextLink'] ?? ''
    }

    return messages
  }

  async getMessage(messageId: string): Promise<GraphMessage> {
    const mailbox = encodeURIComponent(this.config.mailbox)
    const params = new URLSearchParams({
      $select: 'id,subject,receivedDateTime,from,body',
      $expand: 'attachments($select=id,name,contentType,size,isInline)',
    })
    const response = await this.request(
      `${GRAPH_ROOT}/users/${mailbox}/messages/${encodeURIComponent(messageId)}?${params}`,
      `${IMMUTABLE_ID_PREFERENCE}, outlook.body-content-type="text"`,
    )
    const message = (await response.json().catch(() => null)) as GraphMessage | null
    if (!message || typeof message.id !== 'string') {
      throw new CareersEmailClientError(
        'INVALID_GRAPH_RESPONSE',
        'Microsoft returned an invalid message',
      )
    }
    return message
  }

  async downloadAttachment(messageId: string, attachmentId: string): Promise<Buffer> {
    const mailbox = encodeURIComponent(this.config.mailbox)
    const response = await this.request(
      `${GRAPH_ROOT}/users/${mailbox}/messages/${encodeURIComponent(messageId)}/attachments/${encodeURIComponent(attachmentId)}/$value`,
    )
    return Buffer.from(await response.arrayBuffer())
  }
}

let singleton: { key: string; client: CareersEmailClient } | null = null

export function getCareersEmailClient(): CareersEmailClient {
  const config = envConfig()
  if (!config) {
    throw new CareersEmailClientError(
      'NOT_CONFIGURED',
      'Careers email integration is not configured',
    )
  }
  const key = `${config.tenantId}\u0000${config.clientId}\u0000${config.clientSecret}\u0000${config.mailbox}`
  if (singleton?.key !== key) singleton = { key, client: new CareersEmailClient(config) }
  return singleton.client
}
