export function canRecordMeetingAudio(input: {
  canManage: boolean
  hasRecording: boolean
  platform: string
}) {
  return input.canManage && !input.hasRecording
}
