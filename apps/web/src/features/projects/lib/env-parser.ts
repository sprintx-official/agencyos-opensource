export interface ParsedEnvRow {
  key: string
  value: string
  error?: string
}

export function parseEnvBlock(text: string): ParsedEnvRow[] {
  const rows: ParsedEnvRow[] = []

  for (const rawLine of text.split(/\r?\n/)) {
    const trimmed = rawLine.trim()
    if (!trimmed) continue
    if (trimmed.startsWith('#')) continue

    const withoutExport = trimmed.startsWith('export ') ? trimmed.slice(7).trim() : trimmed

    const eqIdx = withoutExport.indexOf('=')
    if (eqIdx === -1) {
      rows.push({ key: withoutExport, value: '', error: 'Missing =' })
      continue
    }

    const key = withoutExport.slice(0, eqIdx).trim()
    let value = withoutExport.slice(eqIdx + 1).trim()

    if (
      (value.startsWith('"') && value.endsWith('"') && value.length >= 2) ||
      (value.startsWith("'") && value.endsWith("'") && value.length >= 2)
    ) {
      value = value.slice(1, -1)
    }

    if (!key) {
      rows.push({ key: '', value, error: 'Missing key' })
      continue
    }

    rows.push({ key, value })
  }

  const seen = new Map<string, number>()
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i]
    if (r.error || !r.key) continue
    const prevIdx = seen.get(r.key)
    if (prevIdx !== undefined) {
      rows[prevIdx] = { ...rows[prevIdx], error: 'Overwritten by later duplicate' }
    }
    seen.set(r.key, i)
  }

  return rows
}

export function looksLikeMultiLineEnvPaste(text: string): boolean {
  const lines = text.split(/\r?\n/).filter((l) => l.trim() && !l.trim().startsWith('#'))
  if (lines.length < 2) return false
  const withEq = lines.filter((l) => {
    const stripped = l.trim().startsWith('export ') ? l.trim().slice(7) : l.trim()
    return stripped.includes('=')
  })
  return withEq.length >= 2
}

export function looksLikeSingleLineEnvPaste(text: string): boolean {
  const lines = text.split(/\r?\n/).filter((l) => l.trim() && !l.trim().startsWith('#'))
  if (lines.length !== 1) return false
  const stripped = lines[0].trim().startsWith('export ')
    ? lines[0].trim().slice(7)
    : lines[0].trim()
  return stripped.includes('=')
}
