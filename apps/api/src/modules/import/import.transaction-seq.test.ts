import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

describe('imported seq assignment', () => {
  it('a re-import never lowers the chat seq counter', () => {
    const source = fs.readFileSync(path.join(__dirname, 'import.transaction-service.ts'), 'utf8')
    expect(source).toMatch(/SET "msgSeq" = GREATEST\(\s*c\."msgSeq",/)
  })
})
