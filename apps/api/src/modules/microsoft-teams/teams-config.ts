import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'
import { TeamsError } from './teams-policy'

export function teamsConfig() {
  const tenant = process.env.MICROSOFT_TENANT_ID
  const clientId = process.env.MICROSOFT_CLIENT_ID
  const clientSecret = process.env.MICROSOFT_CLIENT_SECRET
  const callback = process.env.TEAMS_CALLBACK_URL
  const key = process.env.TEAMS_TOKEN_STORE_KEY
  const frontend = process.env.FRONTEND_URL
  if (!tenant || !clientId || !clientSecret || !callback || !key || key.length < 32 || !frontend)
    return null
  if (!/^[a-zA-Z0-9.-]+$/.test(tenant) || ['common', 'organizations', 'consumers'].includes(tenant))
    return null
  return { tenant, clientId, clientSecret, callback, key, frontend }
}
export function requireTeamsConfig() {
  const config = teamsConfig()
  if (!config) throw new TeamsError('Teams integration is not configured', 503)
  return config
}
function tokenKey() {
  return createHash('sha256').update(requireTeamsConfig().key).digest()
}
export function encryptTeamsToken(value: string) {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', tokenKey(), iv)
  const data = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()])
  return [iv, cipher.getAuthTag(), data].map((part) => part.toString('base64')).join('.')
}
export function decryptTeamsToken(value: string) {
  const parts = value.split('.')
  if (parts.length !== 3) throw new TeamsError('Invalid Teams credential')
  const [iv, tag, data] = parts.map((part) => Buffer.from(part, 'base64'))
  if (iv.length !== 12 || tag.length !== 16) throw new TeamsError('Invalid Teams credential')
  const decipher = createDecipheriv('aes-256-gcm', tokenKey(), iv)
  decipher.setAuthTag(tag)
  return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8')
}
