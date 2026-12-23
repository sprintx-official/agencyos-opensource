import type Anthropic from '@anthropic-ai/sdk'
import { getAnthropic } from './anthropic'

const DEFAULT_MAX_TOKENS = 32_000
const STREAM_THRESHOLD = 16_000

class StructuredJsonError extends Error {}

export interface StructuredJsonOptions {
  model: string
  system?: string
  prompt: string
  jsonSchema: object
  effort?: 'low' | 'medium' | 'high'
  maxTokens?: number
}

type Schema = Record<string, unknown>

function isObject(value: unknown): value is Schema {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

function isNullable(schema: unknown): boolean {
  if (!isObject(schema)) return false
  if (Array.isArray(schema.type) && schema.type.includes('null')) return true
  return Array.isArray(schema.enum) && schema.enum.includes(null)
}

function withoutNull(schema: Schema): Schema {
  const out = { ...schema }
  if (Array.isArray(out.type)) {
    const types = out.type.filter((t) => t !== 'null')
    out.type = types.length === 1 ? types[0] : types
  }
  if (Array.isArray(out.enum)) out.enum = out.enum.filter((v) => v !== null)
  return out
}

// Union-typed parameters are capped by the API, so nullable fields are sent as optional and refilled with null.
function normalizeSchema(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(normalizeSchema)
  if (!isObject(node)) return node
  const source = isNullable(node) ? withoutNull(node) : node
  const out: Schema = {}
  for (const [key, value] of Object.entries(source)) out[key] = normalizeSchema(value)
  if (isObject(source.properties) && Array.isArray(source.required)) {
    const props = source.properties
    out.required = source.required.filter((name) => !isNullable(props[name as string]))
  }
  return out
}

function restoreNulls(value: unknown, schema: unknown): unknown {
  if (!isObject(schema)) return value
  if (Array.isArray(value)) return value.map((item) => restoreNulls(item, schema.items))
  if (!isObject(value) || !isObject(schema.properties)) return value
  const out: Schema = { ...value }
  for (const [name, propSchema] of Object.entries(schema.properties)) {
    if (out[name] === undefined) {
      if (isNullable(propSchema)) out[name] = null
    } else {
      out[name] = restoreNulls(out[name], propSchema)
    }
  }
  return out
}

async function requestMessage(opts: StructuredJsonOptions): Promise<string> {
  const maxTokens = opts.maxTokens ?? DEFAULT_MAX_TOKENS
  const system = opts.system
  const params: Anthropic.MessageCreateParamsNonStreaming = {
    model: opts.model,
    max_tokens: maxTokens,
    ...(system && { system }),
    messages: [{ role: 'user', content: opts.prompt }],
    output_config: {
      format: { type: 'json_schema', schema: normalizeSchema(opts.jsonSchema) as never },
      effort: opts.effort ?? 'low',
    },
  }
  const client = getAnthropic()
  const message =
    maxTokens > STREAM_THRESHOLD
      ? await client.messages.stream(params).finalMessage()
      : await client.messages.create(params)

  if (message.stop_reason === 'refusal' || message.stop_reason === 'max_tokens') {
    throw new StructuredJsonError(
      message.stop_reason === 'refusal'
        ? 'Model refused the request'
        : 'Model output was truncated at max_tokens',
    )
  }
  const text = message.content
    .flatMap((block) => (block.type === 'text' ? [block.text] : []))
    .join('')
    .trim()
  if (!text) throw new StructuredJsonError('Model returned no output')
  return JSON.stringify(restoreNulls(JSON.parse(text), opts.jsonSchema))
}

export async function runStructuredJson(opts: StructuredJsonOptions): Promise<string> {
  return requestMessage(opts)
}
