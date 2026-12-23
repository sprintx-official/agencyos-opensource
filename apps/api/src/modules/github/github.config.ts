export interface GitHubConfig {
  appId: string
  appSlug: string
  clientId: string
  clientSecret: string
  privateKey: string
  webhookSecret: string
  tokenStoreKey: string
  callbackUrl: string
  frontendUrl: string
}

const requiredVariables = [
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

export function getGitHubConfig(): GitHubConfig | null {
  if (process.env.GITHUB_INTEGRATION_ENABLED !== 'true') return null

  const missing = requiredVariables.filter((name) => !process.env[name])
  if (missing.length > 0) {
    throw new Error(`GitHub integration configuration is missing: ${missing.join(', ')}`)
  }
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(process.env.GITHUB_APP_SLUG!)) {
    throw new Error('GitHub integration configuration is invalid: GITHUB_APP_SLUG')
  }

  return {
    appId: process.env.GITHUB_APP_ID!,
    appSlug: process.env.GITHUB_APP_SLUG!,
    clientId: process.env.GITHUB_CLIENT_ID!,
    clientSecret: process.env.GITHUB_CLIENT_SECRET!,
    privateKey: Buffer.from(process.env.GITHUB_APP_PRIVATE_KEY_B64!, 'base64').toString('utf8'),
    webhookSecret: process.env.GITHUB_WEBHOOK_SECRET!,
    tokenStoreKey: process.env.GITHUB_TOKEN_STORE_KEY!,
    callbackUrl: process.env.GITHUB_CALLBACK_URL!,
    frontendUrl: process.env.FRONTEND_URL!,
  }
}
