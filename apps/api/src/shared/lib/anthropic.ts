import Anthropic from '@anthropic-ai/sdk'

export const GHAZI_MODEL = 'claude-opus-5-5'
export const PARSE_MODEL = 'claude-haiku-5-5'

let client: Anthropic | null = null

export function isAnthropicConfigured(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY)
}

export function getAnthropic(): Anthropic {
  if (!client) {
    const apiKey = process.env.ANTHROPIC_API_KEY
    if (!apiKey) throw new Error('ANTHROPIC_API_KEY is not set')
    client = new Anthropic({ apiKey })
  }
  return client
}
