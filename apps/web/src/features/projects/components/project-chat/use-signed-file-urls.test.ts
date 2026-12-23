// @vitest-environment jsdom

import { describe, expect, it } from 'vitest'
import { selectFilesNeedingSignedUrls } from './use-signed-file-urls'

const validId = '123e4567-e89b-42d3-a456-426614174000'
const failedId = '123e4567-e89b-42d3-a456-426614174001'

describe('selectFilesNeedingSignedUrls', () => {
  it('fetches only valid attachment ids that do not already have a URL or cached miss', () => {
    expect(
      selectFilesNeedingSignedUrls(
        [
          { fileId: 'e2e-image' },
          { fileId: 'image-1' },
          { fileId: validId },
          { fileId: '123e4567-e89b-42d3-a456-426614174002', previewUrl: 'https://cdn.test/a.png' },
          { fileId: '123e4567-e89b-42d3-a456-426614174003', storageUrl: 'https://cdn.test/b.png' },
          { fileId: failedId },
        ],
        { [failedId]: '' },
      ),
    ).toEqual([{ fileId: validId }])
  })
})
