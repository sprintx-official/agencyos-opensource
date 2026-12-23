import { PARSE_MODEL } from './anthropic'
import { runStructuredJson } from './anthropic-structured'

export async function runImportParse(options: {
  jsonSchema: object
  prompt: string
}): Promise<string> {
  return runStructuredJson({
    model: PARSE_MODEL,
    effort: 'low',
    jsonSchema: options.jsonSchema,
    prompt: options.prompt,
  })
}
