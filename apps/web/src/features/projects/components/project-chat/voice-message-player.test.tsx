// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { VoiceMessagePlayer } from './voice-message-player'
import {
  audioProgressPercent,
  buildWaveformPeaks,
  formatAudioTime,
} from './voice-message-player-utils'
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const roots: Root[] = []

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

function renderPlayer() {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)

  act(() => {
    root.render(<VoiceMessagePlayer src="https://cdn.example/voice.webm" fileName="voice.webm" />)
  })

  const audio = container.querySelector('audio') as HTMLAudioElement
  return { audio, container }
}

describe('voice message calculations', () => {
  it.each([
    [0, '0:00'],
    [3.9, '0:03'],
    [65, '1:05'],
    [Number.NaN, '0:00'],
  ])('formats %s seconds as %s', (seconds, expected) => {
    expect(formatAudioTime(seconds)).toBe(expected)
  })

  it.each([
    [3, 10, 30],
    [-4, 10, 0],
    [12, 10, 100],
    [4, Number.POSITIVE_INFINITY, 0],
  ])('converts %s of %s seconds to %s percent', (currentTime, duration, expected) => {
    expect(audioProgressPercent(currentTime, duration)).toBe(expected)
  })

  it('reduces audio samples into normalized waveform peaks', () => {
    expect(buildWaveformPeaks(new Float32Array([0, 0.5, -1, 0.25]), 2)).toEqual([0.5, 1])
  })
})

describe('VoiceMessagePlayer', () => {
  it('shows an honest progress track while audio samples are unavailable', () => {
    const { container } = renderPlayer()

    expect(container.querySelector('[data-waveform="progress"]')).not.toBeNull()
    expect(container.querySelector('[data-waveform="bars"]')).toBeNull()
  })

  it('shows duration and played waveform progress from media events', () => {
    const { audio, container } = renderPlayer()
    Object.defineProperties(audio, {
      duration: { configurable: true, value: 10 },
      currentTime: { configurable: true, writable: true, value: 3 },
    })

    act(() => {
      audio.dispatchEvent(new Event('loadedmetadata'))
      audio.dispatchEvent(new Event('timeupdate'))
    })

    expect(container.textContent).toContain('0:03')
    expect(container.textContent).toContain('0:10')
    expect(container.querySelector('[role="slider"]')?.getAttribute('aria-valuenow')).toBe('30')
  })

  it('animates playback progress between timeupdate events', () => {
    let frame: FrameRequestCallback | undefined
    const requestFrame = vi.fn((callback: FrameRequestCallback) => {
      frame = callback
      return 7
    })
    const cancelFrame = vi.fn()
    vi.stubGlobal('requestAnimationFrame', requestFrame)
    vi.stubGlobal('cancelAnimationFrame', cancelFrame)
    const { audio, container } = renderPlayer()
    Object.defineProperties(audio, {
      duration: { configurable: true, value: 10 },
      currentTime: { configurable: true, writable: true, value: 2 },
    })

    act(() => {
      audio.dispatchEvent(new Event('loadedmetadata'))
      audio.dispatchEvent(new Event('play'))
    })
    expect(requestFrame).toHaveBeenCalled()

    audio.currentTime = 4
    act(() => frame?.(100))
    expect(container.querySelector('[role="slider"]')?.getAttribute('aria-valuenow')).toBe('40')

    act(() => audio.dispatchEvent(new Event('pause')))
    expect(cancelFrame).toHaveBeenCalledWith(7)
  })

  it('fills decoded waveform continuously instead of coloring whole bars', async () => {
    class TestAudioContext {
      decodeAudioData = async () => ({
        getChannelData: () => new Float32Array([0.2, 0.8, 0.4, 1]),
      })
      close = async () => undefined
    }
    vi.stubGlobal('AudioContext', TestAudioContext)
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        arrayBuffer: async () => new ArrayBuffer(8),
      }),
    )
    const { audio, container } = renderPlayer()

    await act(async () => {
      await Promise.resolve()
      await Promise.resolve()
    })
    Object.defineProperties(audio, {
      duration: { configurable: true, value: 10 },
      currentTime: { configurable: true, writable: true, value: 3 },
    })
    act(() => {
      audio.dispatchEvent(new Event('loadedmetadata'))
      audio.dispatchEvent(new Event('timeupdate'))
    })

    expect(container.querySelector<HTMLElement>('[data-waveform-fill]')?.style.clipPath).toBe(
      'inset(0 70% 0 0)',
    )
  })

  it('toggles between play and pause controls', async () => {
    const { audio, container } = renderPlayer()
    const play = vi.spyOn(audio, 'play').mockResolvedValue()
    const pause = vi.spyOn(audio, 'pause').mockImplementation(() => undefined)

    await act(async () => {
      ;(
        container.querySelector('button[aria-label="Play voice message"]') as HTMLButtonElement
      ).click()
    })
    expect(play).toHaveBeenCalledOnce()

    act(() => audio.dispatchEvent(new Event('play')))
    ;(
      container.querySelector('button[aria-label="Pause voice message"]') as HTMLButtonElement
    ).click()
    expect(pause).toHaveBeenCalledOnce()
  })

  it('seeks audio from the waveform slider', () => {
    const { audio, container } = renderPlayer()
    Object.defineProperties(audio, {
      duration: { configurable: true, value: 20 },
      currentTime: { configurable: true, writable: true, value: 0 },
    })
    act(() => audio.dispatchEvent(new Event('loadedmetadata')))

    const seek = container.querySelector('[role="slider"]') as HTMLInputElement
    act(() => {
      seek.value = '75'
      seek.dispatchEvent(new Event('input', { bubbles: true }))
      seek.dispatchEvent(new Event('change', { bubbles: true }))
    })

    expect(audio.currentTime).toBe(15)
  })
})
