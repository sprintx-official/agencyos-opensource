import path from 'node:path'
import { readFile, stat } from 'node:fs/promises'
import type { RepositoryContextPlan } from './repository-context-plan'
import type { PreparedRepositoryContext } from './github-context.service'

export const REPOSITORY_EVIDENCE_MISSING_MESSAGE =
  'Code validation did not produce verifiable repository, commit, and line citations. No issues were classified as resolved or unresolved.'

export function sanitizeRepositoryAnswer(text: string, plan: RepositoryContextPlan): string {
  let safe = redactRepositorySecrets(text)
  if (plan.mode !== 'source') return safe
  if (!plan.allowSourceSnippet) {
    safe = safe.replace(
      /```[\s\S]*?```/g,
      '[Source snippet omitted. Ask explicitly to include the relevant lines.]',
    )
    return safe.replace(
      /```[\s\S]*$/g,
      '[Source snippet omitted. Ask explicitly to include the relevant lines.]',
    )
  }

  let remainingLines = 80
  safe = safe.replace(/```([^\n]*)\n([\s\S]*?)```/g, (_match, language, body: string) => {
    if (remainingLines <= 0) return '[Additional source snippet omitted.]'
    const lines = body.replace(/\n$/, '').split('\n')
    const included = lines.slice(0, remainingLines)
    remainingLines -= included.length
    const suffix = included.length < lines.length ? '\n… [snippet truncated]' : ''
    return `\`\`\`${language}\n${included.join('\n')}${suffix}\n\`\`\``
  })
  return safe
}

export function redactRepositorySecrets(text: string): string {
  return text
    .replace(/\bgh(?:p|o|u|s|r)_[A-Za-z0-9_]{20,}\b/g, '[REDACTED]')
    .replace(
      /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g,
      '[REDACTED]',
    )
    .replace(/\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/g, '[REDACTED]')
    .replace(
      /\b[A-Z0-9_]*(?:SECRET|TOKEN|PASSWORD|PRIVATE_KEY)\s*=\s*["']?[^\s"'`]+["']?/gi,
      '[REDACTED]',
    )
}

export async function hasRepositoryEvidence(
  text: string,
  repositories: PreparedRepositoryContext[],
): Promise<boolean> {
  if (repositories.length === 0) return false
  const fenceCount = text.match(/^\s*```/gm)?.length ?? 0
  if (fenceCount % 2 !== 0) return false
  let inCodeFence = false
  const lines = text
    .split('\n')
    .map((line) => {
      const fence = /^\s*```/.test(line)
      const fenced = inCodeFence || fence
      if (fence) inCodeFence = !inCodeFence
      return { line, fenced }
    })
    .filter(({ line }) => line.trim().length > 0)
  const verified = await Promise.all(
    lines.map(({ line }) => hasVerifiedEvidenceTuple(line, repositories)),
  )
  const claimLines = lines
    .map(({ line, fenced }, index) => ({ line, fenced, index }))
    .filter(({ line, fenced }) => !isPresentationOnlyLine(line, fenced))
  return claimLines.length > 0 && claimLines.every(({ index }) => verified[index])
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

async function hasVerifiedEvidenceTuple(
  line: string,
  repositories: PreparedRepositoryContext[],
): Promise<boolean> {
  for (const repository of repositories) {
    if (!new RegExp(`\\b${escapeRegex(repository.fullName)}\\b`, 'i').test(line)) continue
    if (!new RegExp(`\\b${escapeRegex(repository.commitSha)}\\b`, 'i').test(line)) continue
    if (!new RegExp(`(?:^|\\s)${escapeRegex(repository.requestedRef)}(?:\\s|$)`, 'i').test(line)) {
      continue
    }

    const citations = line.matchAll(
      /(?:^|[\s`([])((?:[\w.-]+\/)*[\w.-]+\.[a-z0-9]+)(?::(\d+)|#L(\d+)|\s+lines?\s+(\d+))/gim,
    )
    for (const citation of citations) {
      const lineNumber = Number(citation[2] ?? citation[3] ?? citation[4])
      if (await citationExists(repository.localPath, citation[1], lineNumber)) return true
    }
  }
  return false
}

async function citationExists(
  repositoryPath: string,
  relativePath: string,
  lineNumber: number,
): Promise<boolean> {
  if (!Number.isSafeInteger(lineNumber) || lineNumber < 1) return false
  const root = path.resolve(repositoryPath)
  const candidate = path.resolve(root, relativePath)
  if (!candidate.startsWith(`${root}${path.sep}`)) return false
  try {
    const metadata = await stat(candidate)
    if (!metadata.isFile() || metadata.size > 5 * 1024 * 1024) return false
    const content = await readFile(candidate, 'utf8')
    return lineNumber <= content.split('\n').length
  } catch {
    return false
  }
}

function isPresentationOnlyLine(line: string, fenced: boolean): boolean {
  if (fenced) return true
  const trimmed = line.trim()
  const heading = trimmed.match(/^#{1,6}\s+(.+)$/)
  if (heading) {
    return /^(?:evidence|findings|results|resolved|unresolved|fixed|not fixed|unconfirmed)(?:\s+issues)?\s*:?\s*$/i.test(
      heading[1],
    )
  }
  return (
    /^(?:resolved|unresolved|fixed|not fixed|unconfirmed)\s*:?\s*$/i.test(trimmed) ||
    /^\|?(?:\s*:?-+:?\s*\|)+$/.test(trimmed)
  )
}
