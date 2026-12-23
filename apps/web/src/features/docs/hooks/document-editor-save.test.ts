import { describe, expect, it } from 'vitest'

import { bodySaveData, titleSaveData } from './document-editor-save'

describe('document editor REST save payloads', () => {
  it('never includes body HTML in a title autosave', () => {
    expect(titleSaveData('Renamed document')).toEqual({ title: 'Renamed document' })
  })

  it('suppresses REST body saves while collaboration owns the body', () => {
    expect(bodySaveData('<p>Live body</p>', true)).toBeNull()
  })

  it('keeps legacy body persistence when collaboration is disabled', () => {
    expect(bodySaveData('<p>Legacy body</p>', false)).toEqual({
      content: '<p>Legacy body</p>',
    })
  })
})
