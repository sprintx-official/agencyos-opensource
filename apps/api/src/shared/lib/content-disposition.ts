// Strips CR/LF/NUL and escapes quotes so a filename can't split the header; non-ASCII names get RFC 5987 filename*
const ASCII_PRINTABLE = /^[ -~]+$/

// eslint-disable-next-line no-control-regex -- the whole point is to strip CR/LF/NUL
const HEADER_FORBIDDEN = /[\r\n\x00]/g

export function contentDispositionHeader(
  disposition: 'attachment' | 'inline',
  fileName: string,
): string {
  const cleaned = fileName.replace(HEADER_FORBIDDEN, '').trim() || 'file'
  const ascii = cleaned.replace(/"/g, '\\"')
  if (ASCII_PRINTABLE.test(cleaned)) {
    return `${disposition}; filename="${ascii}"`
  }
  return `${disposition}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(cleaned)}`
}
