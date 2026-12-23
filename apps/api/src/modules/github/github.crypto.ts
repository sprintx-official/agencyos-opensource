import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'
import { getGitHubConfig } from './github.config'

export function encryptGitHubToken(value: string): string {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', tokenKey(), iv)
  const ciphertext = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()])
  return [iv, cipher.getAuthTag(), ciphertext].map((part) => part.toString('base64')).join('.')
}

export function decryptGitHubToken(value: string): string {
  const parts = value.split('.')
  if (parts.length !== 3 || parts.some((part) => part.length === 0)) {
    throw new Error('Invalid GitHub token ciphertext')
  }

  const [ivValue, tagValue, ciphertextValue] = parts
  const iv = Buffer.from(ivValue, 'base64')
  const tag = Buffer.from(tagValue, 'base64')
  if (iv.length !== 12 || tag.length !== 16) {
    throw new Error('Invalid GitHub token ciphertext')
  }

  const decipher = createDecipheriv('aes-256-gcm', tokenKey(), iv)
  decipher.setAuthTag(tag)
  return Buffer.concat([
    decipher.update(Buffer.from(ciphertextValue, 'base64')),
    decipher.final(),
  ]).toString('utf8')
}

function tokenKey(): Buffer {
  const config = getGitHubConfig()
  if (!config) throw new Error('GitHub integration is disabled')
  return createHash('sha256').update(config.tokenStoreKey).digest()
}
