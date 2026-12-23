import { sign } from 'node:crypto'
import { getGitHubConfig } from './github.config'

export function createGitHubAppJwt(now: Date = new Date()): string {
  const config = getGitHubConfig()
  if (!config) throw new Error('GitHub integration is disabled')

  const issuedAt = Math.floor(now.getTime() / 1000)
  const header = encodeJson({ alg: 'RS256', typ: 'JWT' })
  const payload = encodeJson({
    iat: issuedAt,
    exp: issuedAt + 9 * 60,
    iss: config.appId,
  })
  const content = `${header}.${payload}`
  const signature = sign('RSA-SHA256', Buffer.from(content), config.privateKey)
  return `${content}.${signature.toString('base64url')}`
}

function encodeJson(value: Record<string, string | number>): string {
  return Buffer.from(JSON.stringify(value)).toString('base64url')
}
