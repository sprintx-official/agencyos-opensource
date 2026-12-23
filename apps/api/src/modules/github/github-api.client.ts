import { createGitHubAppJwt } from './github-app-auth'
import { getGitHubConfig } from './github.config'

const githubApiUrl = 'https://api.github.com'
const githubOAuthUrl = 'https://github.com/login/oauth/access_token'
const githubHeaders = {
  Accept: 'application/vnd.github+json',
  'User-Agent': 'AgencyOS-GitHub-Integration',
  'X-GitHub-Api-Version': '2026-03-10',
}

export interface GitHubRequestOptions {
  token?: string
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  body?: unknown
  headers?: Record<string, string>
}

interface GitHubTransportOptions extends GitHubRequestOptions {
  serializedJsonBody?: string
}

export interface GitHubOAuthTokenResponse {
  access_token: string
  token_type: string
  scope?: string
  expires_in?: number
  refresh_token?: string
  refresh_token_expires_in?: number
}

export interface GitHubUser {
  id: string
  login: string
  avatar_url: string | null
}

interface GitHubInstallation {
  id: string
  account: {
    id: string
    login: string
    type: string
    avatar_url?: string | null
  }
  repository_selection: 'all' | 'selected'
  suspended_at: string | null
}

export interface GitHubRepository {
  id: string
  name: string
  full_name: string
  private: boolean
  visibility?: 'public' | 'private' | 'internal'
  default_branch: string
  owner: {
    login: string
  }
}

export interface GitHubInstallationsResponse {
  total_count: number
  installations: GitHubInstallation[]
}

interface GitHubInstallationRepositoriesResponse {
  total_count: number
  repository_selection?: 'all' | 'selected'
  repositories: GitHubRepository[]
}

export interface GitHubInstallationToken {
  token: string
  expires_at: string
  permissions?: Record<string, string>
  repository_selection?: 'all' | 'selected'
}

class GitHubApiError extends Error {
  readonly status: number
  readonly requestId: string | undefined

  constructor(status: number, requestId: string | undefined) {
    super(`GitHub API request failed with status ${status}`)
    this.name = 'GitHubApiError'
    this.status = status
    this.requestId = requestId
  }
}

export async function githubRequest<T>(
  path: string,
  options: GitHubRequestOptions = {},
): Promise<T> {
  return sendGitHubRequest(path, options)
}

async function sendGitHubRequest<T>(path: string, options: GitHubTransportOptions): Promise<T> {
  const headers: Record<string, string> = {
    ...options.headers,
    ...githubHeaders,
  }
  const body =
    options.serializedJsonBody ??
    (options.body === undefined ? undefined : JSON.stringify(options.body))
  if (options.token) headers.Authorization = `Bearer ${options.token}`
  if (body !== undefined) headers['Content-Type'] = 'application/json'

  const response = await fetch(`${githubApiUrl}${normalizePath(path)}`, {
    method: options.method ?? 'GET',
    headers,
    body,
  })
  return parseGitHubResponse<T>(response)
}

export function exchangeGitHubCode(code: string): Promise<GitHubOAuthTokenResponse> {
  const config = requireGitHubConfig()
  return requestOAuthToken(
    new URLSearchParams({
      client_id: config.clientId,
      client_secret: config.clientSecret,
      code,
      redirect_uri: config.callbackUrl,
    }),
  )
}

export function refreshGitHubUserToken(refreshToken: string): Promise<GitHubOAuthTokenResponse> {
  const config = requireGitHubConfig()
  return requestOAuthToken(
    new URLSearchParams({
      client_id: config.clientId,
      client_secret: config.clientSecret,
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
    }),
  )
}

export function getGitHubUser(token: string): Promise<GitHubUser> {
  return githubRequest('/user', { token })
}

export function listUserInstallations(token: string): Promise<GitHubInstallationsResponse> {
  return githubRequest('/user/installations', { token })
}

function listUserInstallationRepositories(
  token: string,
  installationId: string,
  page = 1,
): Promise<GitHubInstallationRepositoriesResponse> {
  const params = new URLSearchParams({ per_page: '100', page: String(page) })
  return githubRequest(`/user/installations/${installationId}/repositories?${params}`, { token })
}

export async function listAllUserInstallationRepositories(
  token: string,
  installationId: string,
): Promise<GitHubRepository[]> {
  const repositories: GitHubRepository[] = []
  let page = 1

  while (true) {
    const response = await listUserInstallationRepositories(token, installationId, page)
    repositories.push(...response.repositories)
    if (response.repositories.length < 100 || repositories.length >= response.total_count) {
      return repositories
    }
    page += 1
  }
}

export async function createInstallationToken(
  installationId: string,
  repositoryId: string,
): Promise<GitHubInstallationToken> {
  return sendGitHubRequest(`/app/installations/${installationId}/access_tokens`, {
    method: 'POST',
    token: createGitHubAppJwt(),
    serializedJsonBody: serializeInstallationTokenBody(repositoryId),
  })
}

async function requestOAuthToken(body: URLSearchParams): Promise<GitHubOAuthTokenResponse> {
  const response = await fetch(githubOAuthUrl, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/x-www-form-urlencoded',
      'User-Agent': githubHeaders['User-Agent'],
    },
    body,
  })
  const result = await parseGitHubResponse<GitHubOAuthTokenResponse>(response)
  if (!result.access_token)
    throw new GitHubApiError(400, response.headers.get('x-github-request-id') ?? undefined)
  return result
}

async function parseGitHubResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    throw new GitHubApiError(
      response.status,
      response.headers.get('x-github-request-id') ?? undefined,
    )
  }

  if (response.status === 204) return undefined as T
  const value = await response.text()
  return (value ? JSON.parse(quoteIntegerIdValues(value)) : undefined) as T
}

function quoteIntegerIdValues(value: string): string {
  return value.replace(
    /(?<!\\)("[A-Za-z0-9_]*id"\s*:\s*)(-?\d+)/g,
    (_match, prefix: string, id: string) => `${prefix}"${id}"`,
  )
}

function normalizePath(path: string): string {
  return path.startsWith('/') ? path : `/${path}`
}

function serializeInstallationTokenBody(repositoryId: string): string {
  if (!/^[1-9]\d*$/.test(repositoryId)) throw new Error('Invalid GitHub repository id')
  return `{"repository_ids":[${repositoryId}],"permissions":{"contents":"read","metadata":"read","pull_requests":"read","issues":"read"}}`
}

function requireGitHubConfig() {
  const config = getGitHubConfig()
  if (!config) throw new Error('GitHub integration is disabled')
  return config
}
