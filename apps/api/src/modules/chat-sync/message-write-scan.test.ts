import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const WRITE =
  /\.message\s*\.\s*(update|updateMany|upsert|delete|deleteMany|create|createMany|createManyAndReturn|updateManyAndReturn)\s*\(/g
const RAW = /\b(UPDATE|INSERT\s+INTO|DELETE\s+FROM)\s+"?messages"?(?=[\s;`])/gi
const STAMP = /\b(bumpUpdatedSeq|bumpUpdatedSeqWhere|nextSeq|assignImportedSeqs)\b/

const WRITE_SITES: Record<string, { count: number; stamped: boolean }> = {
  'shared/socket/conversation-message-send.ts': { count: 2, stamped: true },
  'shared/socket/conversation-message-create.ts': { count: 1, stamped: true },
  'shared/socket/conversation-message-action-handlers.ts': { count: 3, stamped: true },
  'shared/socket/conversation-thread-stats.ts': { count: 1, stamped: false },
  'modules/chat-sync/seq.ts': { count: 2, stamped: true },
  'modules/calls/calls.huddle-state.ts': { count: 1, stamped: true },
  'modules/calls/calls.recording-shared.ts': { count: 1, stamped: true },
  'modules/calls/calls.recording.service.ts': { count: 1, stamped: true },
  'modules/project-chat/context-nudge.service.ts': { count: 2, stamped: true },
  'modules/project-chat/celebrations.service.ts': { count: 2, stamped: true },
  'modules/forward-message/forward-message.service.ts': { count: 1, stamped: true },
  'modules/trash/trash-list.service.ts': { count: 1, stamped: true },
  'modules/import/import.message-service.ts': { count: 1, stamped: true },
  'modules/import/import.conversations-service.ts': { count: 2, stamped: true },
  'modules/import/import.transaction-service.ts': { count: 3, stamped: true },
  'modules/import/import.agent-review.service.ts': { count: 1, stamped: false },
  'modules/import/import.bulk-review-service.ts': { count: 1, stamped: false },
  'modules/import/import.parser-service.ts': { count: 1, stamped: false },
  'modules/trash/trash.helpers.ts': { count: 1, stamped: false },
  'modules/trash/trash.service.ts': { count: 6, stamped: false },
  'modules/accounts/accounts.service.ts': { count: 1, stamped: false },
}

const SRC = path.resolve(__dirname, '../..')

function sourceFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) return entry.name === '__tests__' ? [] : sourceFiles(full)
    if (!entry.name.endsWith('.ts') || /\.test(-support)?\.ts$/.test(entry.name)) return []
    return [full]
  })
}

const relative = (file: string) => path.relative(SRC, file).split(path.sep).join('/')

function scan(): Record<string, number> {
  const counts: Record<string, number> = {}
  for (const file of sourceFiles(SRC)) {
    const source = fs.readFileSync(file, 'utf8')
    const hits = (source.match(WRITE)?.length ?? 0) + (source.match(RAW)?.length ?? 0)
    if (hits > 0) counts[relative(file)] = hits
  }
  return counts
}

describe('message write sites', () => {
  it('every message write site is reviewed', () => {
    expect(scan()).toEqual(
      Object.fromEntries(Object.entries(WRITE_SITES).map(([file, site]) => [file, site.count])),
    )
  })

  it('every stamped site references a seq helper', () => {
    for (const [file, site] of Object.entries(WRITE_SITES)) {
      if (!site.stamped) continue
      const source = fs.readFileSync(path.join(SRC, file), 'utf8')
      expect(STAMP.test(source), file).toBe(true)
    }
  })
})
