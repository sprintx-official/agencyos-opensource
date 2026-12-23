import type { CredentialInfo } from '@agencyos/types'

export function buildDotEnv(value: Record<string, string | null>): string {
  return Object.entries(value)
    .map(([key, val]) => `${key}=${val ?? ''}`)
    .join('\n')
}

export function buildDotEnvFromCredentials(credentials: CredentialInfo[]): string {
  return credentials
    .filter((c) => c.type === 'ENV_VAR')
    .map((c) => buildDotEnv(c.value))
    .filter((block) => block.length > 0)
    .join('\n')
}
