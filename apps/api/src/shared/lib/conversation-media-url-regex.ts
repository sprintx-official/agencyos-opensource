// Conservative URL pattern: requires explicit http:// or https:// scheme.
// Bare "www.foo.com" is intentionally not matched, to keep false positives low.
// The same source string is used by Postgres (`~*`) and the JS extractor below.
const URL_REGEX_SOURCE = 'https?://[^\\s<>"\']+'

const URL_REGEX = new RegExp(URL_REGEX_SOURCE, 'gi')

export function extractUrls(content: string): string[] {
  const matches = content.match(URL_REGEX)
  if (!matches) return []
  return Array.from(new Set(matches.map((u) => u.replace(/[.,;:!?)\]]+$/, ''))))
}
