import { execFile } from 'node:child_process'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'

const run = promisify(execFile)

const NOT_PLAYABLE_ON_IOS = new Set(['audio/webm', 'audio/ogg'])

export function needsAudioTranscode(mimeType: string): boolean {
  return NOT_PLAYABLE_ON_IOS.has(mimeType.split(';')[0]!.trim().toLowerCase())
}

export async function transcodeToM4a(
  buffer: Buffer,
  fileName: string,
): Promise<{ buffer: Buffer; fileName: string; mimeType: string }> {
  const dir = await mkdtemp(path.join(tmpdir(), 'audio-transcode-'))
  const input = path.join(dir, 'input')
  const output = path.join(dir, 'output.m4a')
  try {
    await writeFile(input, buffer)
    await run(
      'ffmpeg',
      [
        '-v',
        'error',
        '-i',
        input,
        '-vn',
        '-c:a',
        'aac',
        '-b:a',
        '64k',
        '-ac',
        '1',
        '-movflags',
        '+faststart',
        output,
      ],
      { timeout: 120_000 },
    )
    const base = path.basename(fileName, path.extname(fileName))
    return { buffer: await readFile(output), fileName: `${base}.m4a`, mimeType: 'audio/mp4' }
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}
