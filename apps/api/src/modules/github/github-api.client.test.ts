import { generateKeyPairSync } from 'node:crypto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createGitHubAppJwt } from './github-app-auth'
import {
  createInstallationToken,
  exchangeGitHubCode,
  getGitHubUser,
  githubRequest,
  listAllUserInstallationRepositories,
  refreshGitHubUserToken,
} from './github-api.client'
import { getGitHubConfig } from './github.config'
import { decryptGitHubToken, encryptGitHubToken } from './github.crypto'

const githubEnvKeys = [
  'GITHUB_INTEGRATION_ENABLED',
  'GITHUB_APP_ID',
  'GITHUB_APP_SLUG',
  'GITHUB_CLIENT_ID',
  'GITHUB_CLIENT_SECRET',
  'GITHUB_APP_PRIVATE_KEY_B64',
  'GITHUB_WEBHOOK_SECRET',
  'GITHUB_TOKEN_STORE_KEY',
  'GITHUB_CALLBACK_URL',
  'FRONTEND_URL',
] as const

const originalEnv = Object.fromEntries(
  githubEnvKeys.map((key) => [key, process.env[key]]),
) as Record<(typeof githubEnvKeys)[number], string | undefined>

const privateKey = generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey.export({
  type: 'pkcs8',
  format: 'pem',
})

function setGitHubEnv() {
  process.env.GITHUB_INTEGRATION_ENABLED = 'true'
  process.env.GITHUB_APP_ID = '12345'
  process.env.GITHUB_APP_SLUG = 'agencyos-development'
  process.env.GITHUB_CLIENT_ID = 'client-id'
  process.env.GITHUB_CLIENT_SECRET = 'client-secret'
  process.env.GITHUB_APP_PRIVATE_KEY_B64 = Buffer.from(privateKey).toString('base64')
  process.env.GITHUB_WEBHOOK_SECRET = 'webhook-secret'
  process.env.GITHUB_TOKEN_STORE_KEY = 'token-store-secret'
  process.env.GITHUB_CALLBACK_URL = 'http://localhost:4000/api/v1/github/connection/callback'
  process.env.FRONTEND_URL = 'http://localhost:5173'
}

function decodeJwtPart(value: string) {
  return JSON.parse(Buffer.from(value, 'base64url').toString('utf8')) as Record<string, unknown>
}

describe('GitHub configuration', () => {
  beforeEach(setGitHubEnv)

  afterEach(() => {
    for (const key of githubEnvKeys) {
      const value = originalEnv[key]
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
  })

  it('returns null unless the integration is explicitly enabled', () => {
    process.env.GITHUB_INTEGRATION_ENABLED = 'false'
    expect(getGitHubConfig()).toBeNull()

    process.env.GITHUB_INTEGRATION_ENABLED = 'TRUE'
    expect(getGitHubConfig()).toBeNull()
  })

  it('reports every missing enabled variable without exposing configured values', () => {
    delete process.env.GITHUB_CLIENT_SECRET
    delete process.env.GITHUB_WEBHOOK_SECRET

    expect(() => getGitHubConfig()).toThrow('GITHUB_CLIENT_SECRET, GITHUB_WEBHOOK_SECRET')

    try {
      getGitHubConfig()
    } catch (error) {
      expect((error as Error).message).not.toContain('client-id')
      expect((error as Error).message).not.toContain('token-store-secret')
    }
  })

  it('decodes the app private key', () => {
    expect(getGitHubConfig()?.privateKey).toBe(privateKey)
  })

  it('rejects an invalid app slug', () => {
    process.env.GITHUB_APP_SLUG = 'AgencyOS Development'
    expect(() => getGitHubConfig()).toThrow(
      'GitHub integration configuration is invalid: GITHUB_APP_SLUG',
    )
  })
})

describe('GitHub credentials', () => {
  beforeEach(setGitHubEnv)

  afterEach(() => {
    for (const key of githubEnvKeys) {
      const value = originalEnv[key]
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
  })

  it('encrypts tokens with authenticated random ciphertext and round-trips them', () => {
    const first = encryptGitHubToken('github_pat_secret')
    const second = encryptGitHubToken('github_pat_secret')

    expect(first).not.toContain('github_pat_secret')
    expect(first.split('.')).toHaveLength(3)
    expect(second).not.toBe(first)
    expect(decryptGitHubToken(first)).toBe('github_pat_secret')
  })

  it('signs a nine-minute RS256 app JWT with the configured app id', () => {
    const jwt = createGitHubAppJwt(new Date('2026-07-26T12:00:00.000Z'))
    const [headerValue, payloadValue] = jwt.split('.')
    const header = decodeJwtPart(headerValue)
    const payload = decodeJwtPart(payloadValue)

    expect(header).toMatchObject({ alg: 'RS256', typ: 'JWT' })
    expect(payload.iss).toBe('12345')
    expect(Number(payload.exp) - Number(payload.iat)).toBe(9 * 60)
  })
})

describe('GitHub API client', () => {
  beforeEach(setGitHubEnv)

  afterEach(() => {
    vi.unstubAllGlobals()
    for (const key of githubEnvKeys) {
      const value = originalEnv[key]
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
  })

  it('sets the versioned GitHub headers and sanitizes API failures', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ message: 'token github_pat_secret is invalid' }), {
        status: 401,
        headers: { 'x-github-request-id': 'request-1' },
      }),
    )
    vi.stubGlobal('fetch', fetchMock)

    await expect(githubRequest('/user', { token: 'bad' })).rejects.toMatchObject({
      message: 'GitHub API request failed with status 401',
      status: 401,
      requestId: 'request-1',
    })

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(init.headers).toMatchObject({
      Accept: 'application/vnd.github+json',
      Authorization: 'Bearer bad',
      'User-Agent': 'AgencyOS-GitHub-Integration',
      'X-GitHub-Api-Version': '2026-03-10',
    })
  })

  it('uses form-encoded authorization-code and refresh grants', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ access_token: 'access-1', token_type: 'bearer' }), {
          status: 200,
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            access_token: 'access-2',
            refresh_token: 'refresh-2',
            token_type: 'bearer',
          }),
          { status: 200 },
        ),
      )
    vi.stubGlobal('fetch', fetchMock)

    await expect(exchangeGitHubCode('code-1')).resolves.toMatchObject({
      access_token: 'access-1',
    })
    await expect(refreshGitHubUserToken('refresh-1')).resolves.toMatchObject({
      access_token: 'access-2',
      refresh_token: 'refresh-2',
    })

    const firstBody = fetchMock.mock.calls[0]?.[1]?.body
    const secondBody = fetchMock.mock.calls[1]?.[1]?.body
    expect(firstBody).toBeInstanceOf(URLSearchParams)
    expect(String(firstBody)).toContain('redirect_uri=')
    expect(String(secondBody)).toContain('grant_type=refresh_token')
  })

  it('limits installation tokens to one repository and read-only permissions', async () => {
    const repositoryId = '9007199254740993'
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          token: 'installation-token',
          expires_at: '2026-07-26T13:00:00Z',
        }),
        { status: 201 },
      ),
    )
    vi.stubGlobal('fetch', fetchMock)

    await createInstallationToken('installation-1', repositoryId)

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('https://api.github.com/app/installations/installation-1/access_tokens')
    expect(String(init.body)).toBe(
      `{"repository_ids":[${repositoryId}],"permissions":{"contents":"read","metadata":"read","pull_requests":"read","issues":"read"}}`,
    )
  })

  it('rejects malformed repository ids before making a request', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)

    await expect(createInstallationToken('installation-1', '123-or-456')).rejects.toThrow(
      'Invalid GitHub repository id',
    )
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('preserves GitHub numeric ids beyond JavaScript safe integers as strings', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          new Response(
            '{"id":9007199254740993,"login":"builder","avatar_url":null,"profile":{"node_id":"abc"}}',
            { status: 200 },
          ),
        ),
    )
    await expect(getGitHubUser('token')).resolves.toMatchObject({
      id: '9007199254740993',
      login: 'builder',
    })
  })

  it('loads every page of repositories available to an installation', async () => {
    const repositories = Array.from({ length: 100 }, (_, index) => ({
      id: String(index + 1),
      name: `repository-${index + 1}`,
      full_name: `acme/repository-${index + 1}`,
      private: true,
      default_branch: 'main',
      owner: { login: 'acme' },
    }))
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ total_count: 101, repositories }), { status: 200 }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            total_count: 101,
            repositories: [
              {
                id: '101',
                name: 'repository-101',
                full_name: 'acme/repository-101',
                private: true,
                default_branch: 'main',
                owner: { login: 'acme' },
              },
            ],
          }),
          { status: 200 },
        ),
      )
    vi.stubGlobal('fetch', fetchMock)

    const result = await listAllUserInstallationRepositories('token', 'installation-1')

    expect(result).toHaveLength(101)
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      'https://api.github.com/user/installations/installation-1/repositories?per_page=100&page=1',
      'https://api.github.com/user/installations/installation-1/repositories?per_page=100&page=2',
    ])
  })
})
