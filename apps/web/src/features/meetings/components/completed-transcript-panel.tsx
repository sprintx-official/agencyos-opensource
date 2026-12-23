import type { MeetingInfo } from '../types'
import { CompletedTranscriptEditor } from './completed-transcript-editor'

interface CompletedTranscriptPanelProps {
  meeting: MeetingInfo
  canManage: boolean
}

export function CompletedTranscriptPanel({ meeting, canManage }: CompletedTranscriptPanelProps) {
  return <CompletedTranscriptEditor meeting={meeting} canManage={canManage} onSaved={() => {}} />
}
