// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it } from 'vitest'
import { PhotoTile } from './photo-tile'

const roots: Root[] = []
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
})

function render(src: string | null) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)
  act(() =>
    root.render(
      <PhotoTile src={src} alt="Apollo" className="w-6 h-6 rounded">
        AP
      </PhotoTile>,
    ),
  )
  return container
}

describe('PhotoTile', () => {
  it('shows the photo instead of initials when one is set', () => {
    const container = render('https://signed/avatars/apollo.png')
    const img = container.querySelector('img')

    expect(img?.getAttribute('src')).toBe('https://signed/avatars/apollo.png')
    expect(img?.getAttribute('alt')).toBe('Apollo')
    expect(img?.className).toContain('w-6 h-6 rounded')
    expect(container.textContent).not.toContain('AP')
  })

  it('keeps the initials tile when there is no photo', () => {
    const container = render(null)

    expect(container.querySelector('img')).toBeNull()
    expect(container.textContent).toBe('AP')
    expect(container.firstElementChild?.className).toBe('w-6 h-6 rounded')
  })
})
