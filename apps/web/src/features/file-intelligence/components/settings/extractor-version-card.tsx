import { useQuery } from '@tanstack/react-query'
import { fetchDashboard } from '../../api'

export function ExtractorVersionCard() {
  const q = useQuery({
    queryKey: ['file-intelligence', 'dashboard'],
    queryFn: fetchDashboard,
  })
  const v = q.data?.extractorVersion
  if (!v) return null
  return (
    <section className="bg-white border border-border rounded-xl p-5">
      <h2 className="text-sm font-medium text-ink mb-3">Extractor versions</h2>
      <ul className="text-sm space-y-1">
        <li>
          <strong>Service:</strong> {v.extractorVersion}
        </li>
        <li>
          <strong>Docling:</strong> {v.doclingVersion}
        </li>
        <li>
          <strong>Tika:</strong> {v.tikaVersion}
        </li>
        <li>
          <strong>Whisper model:</strong> {v.whisperModel}
        </li>
        <li className="text-muted text-xs">
          <strong>OCR languages:</strong> {v.ocrLanguages}
        </li>
      </ul>
    </section>
  )
}
