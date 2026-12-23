import { describe, expect, it } from 'vitest'

import {
  documentCollaborationDocumentName,
  documentCollaborationUrl,
} from './document-collaboration-utils'

describe('document collaboration utilities', () => {
  it('creates document-scoped room names', () => {
    expect(documentCollaborationDocumentName('doc-1')).toBe('doc:doc-1')
  })

  it.each([
    ['http://localhost:4000', 'ws://localhost:4000/collaboration'],
    ['https://os-api.example.com/api/v1', 'wss://os-api.example.com/collaboration'],
  ])('maps %s to %s', (origin, expected) => {
    expect(documentCollaborationUrl(origin)).toBe(expected)
  })
})
