import { execFile } from 'node:child_process'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'
import { describe, expect, it } from 'vitest'
import { needsAudioTranscode, transcodeToM4a } from './audio-transcode'

const run = promisify(execFile)

async function makeWebmVoice(): Promise<Buffer> {
  const dir = await mkdtemp(path.join(tmpdir(), 'voice-test-'))
  const file = path.join(dir, 'in.webm')
  try {
    await run('ffmpeg', [
      '-v',
      'error',
      '-f',
      'lavfi',
      '-i',
      'sine=frequency=440:duration=1',
      '-c:a',
      'libopus',
      file,
    ])
    return await readFile(file)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

describe('needsAudioTranscode', () => {
  it('flags the WebM and Ogg audio browsers record', () => {
    expect(needsAudioTranscode('audio/webm')).toBe(true)
    expect(needsAudioTranscode('audio/webm;codecs=opus')).toBe(true)
    expect(needsAudioTranscode('AUDIO/OGG')).toBe(true)
  })

  it('leaves formats iOS already plays alone', () => {
    expect(needsAudioTranscode('audio/mp4')).toBe(false)
    expect(needsAudioTranscode('audio/mpeg')).toBe(false)
    expect(needsAudioTranscode('video/webm')).toBe(false)
  })
})

describe('transcodeToM4a', () => {
  it('turns a WebM voice note into AAC in an MP4 container', async () => {
    const out = await transcodeToM4a(await makeWebmVoice(), 'voice-1733800000000.webm')

    expect(out.mimeType).toBe('audio/mp4')
    expect(out.fileName).toBe('voice-1733800000000.m4a')
    expect(out.buffer.subarray(4, 8).toString('latin1')).toBe('ftyp')
    expect(out.buffer.includes('mp4a')).toBe(true)
  })

  it('rejects bytes ffmpeg cannot decode', async () => {
    await expect(transcodeToM4a(Buffer.from('not audio'), 'voice.webm')).rejects.toThrow()
  })
})
