// Media keys are stored in original case and lowercase for case-insensitive matching.
interface WhatsAppZipContents {
  text: string
  media: Map<string, File>
}

export async function unzipWhatsAppExport(
  file: File,
): Promise<WhatsAppZipContents | { error: string }> {
  try {
    const { unzipSync } = await import('fflate')
    const buf = new Uint8Array(await file.arrayBuffer())
    const entries = unzipSync(buf)
    let text: string | null = null
    const media = new Map<string, File>()
    for (const [path, bytes] of Object.entries(entries)) {
      if (path.endsWith('/')) continue
      const basename = path.split('/').pop() ?? path
      if (basename.toLowerCase().endsWith('.txt') && text === null) {
        text = new TextDecoder('utf-8').decode(bytes)
      } else {
        const f = new File([bytes as BlobPart], basename)
        media.set(basename, f)
        media.set(basename.toLowerCase(), f)
      }
    }
    if (!text) return { error: "Couldn't find a chat .txt inside that zip" }
    return { text, media }
  } catch {
    return { error: 'Could not read that .zip — is it a WhatsApp export?' }
  }
}
