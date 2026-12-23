// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { InlineVideoPlayer } from './inline-video-player'

globalThis.IS_REACT_ACT_ENVIRONMENT = true

it('keeps the video footprint while its preview URL is resolving', () => {
  const container = document.createElement('div')
  const root = createRoot(container)
  act(() => root.render(<InlineVideoPlayer title="Demo.mp4" />))
  expect(container.querySelector('[role="status"]')?.textContent).toContain('Loading video')
  expect(container.querySelector('[role="region"]')?.className).toContain('aspect-video')
  expect(container.querySelector('video')).toBeNull()
  act(() => root.unmount())
})

it('offers a working download when the video preview is unavailable', () => {
  const container = document.createElement('div')
  const root = createRoot(container)
  const onDownload = vi.fn()
  act(() => root.render(<InlineVideoPlayer title="Demo.mp4" unavailable onDownload={onDownload} />))
  expect(container.textContent).toContain('Could not play this video')
  expect(container.querySelector('[role="status"]')).toBeNull()
  act(() => container.querySelector('button')?.click())
  expect(onDownload).toHaveBeenCalledOnce()
  act(() => root.unmount())
})
