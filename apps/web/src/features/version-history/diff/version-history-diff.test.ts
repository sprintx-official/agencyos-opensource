// @vitest-environment jsdom

import { describe, expect, it } from 'vitest'
import { buildVersionHistoryDiff } from './version-history-diff'
import { sanitizeVersionHistoryHtml } from './version-history-html'

describe('version history HTML diff', () => {
  it('marks inserted and deleted words', () => {
    expect(buildVersionHistoryDiff('<p>Hello world</p>', '<p>Hello brave world</p>')).toContain(
      '<ins data-version-change="added">brave</ins>',
    )
    expect(buildVersionHistoryDiff('<p>Hello old world</p>', '<p>Hello world</p>')).toContain(
      '<del data-version-change="removed">old</del>',
    )
  })

  it('marks formatting and atomic block replacements', () => {
    const formatting = buildVersionHistoryDiff(
      '<p>Hello <strong>world</strong></p>',
      '<p>Hello <em>world</em></p>',
    )
    expect(formatting).toContain('data-version-change="removed"')
    expect(formatting).toContain('data-version-change="added"')

    const image = buildVersionHistoryDiff(
      '<p><img src="https://example.com/one.png"></p>',
      '<p><img src="https://example.com/two.png"></p>',
    )
    expect(image).toContain('data-version-change="removed-block"')
    expect(image).toContain('data-version-change="added-block"')
  })

  it('removes executable markup and unsafe URLs', () => {
    const sanitized = sanitizeVersionHistoryHtml(
      '<script>alert(1)</script><p onclick="alert(2)">Safe <a href="javascript:alert(3)">link</a></p><custom>text</custom>',
    )

    expect(sanitized).toContain('<p>Safe <a>link</a></p>')
    expect(sanitized).toContain('text')
    expect(sanitized).not.toMatch(/script|onclick|javascript:|custom/i)
  })
})
