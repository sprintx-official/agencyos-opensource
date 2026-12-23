interface LobbyMediaFallbackInput {
  camOn: boolean
  micOn: boolean
  hasCamera: boolean
  hasMicrophone: boolean
  mediaErrorName: string | null
}

const PERMISSION_ERRORS = new Set(['NotAllowedError', 'PermissionDeniedError', 'SecurityError'])
const NOT_FOUND_ERRORS = new Set(['NotFoundError', 'DevicesNotFoundError', 'OverconstrainedError'])

export function getLobbyMediaFallbackLabel(input: LobbyMediaFallbackInput): string {
  if (input.mediaErrorName === 'unsupported') return 'Media capture unsupported'

  if (input.camOn && !input.hasCamera) return 'No camera found'
  if (input.micOn && !input.hasMicrophone && !input.camOn) return 'No microphone found'

  if (input.mediaErrorName && PERMISSION_ERRORS.has(input.mediaErrorName)) {
    if (input.camOn && input.micOn) return 'Camera or mic blocked'
    if (input.camOn) return 'Camera blocked'
    if (input.micOn) return 'Microphone blocked'
  }

  if (input.mediaErrorName && NOT_FOUND_ERRORS.has(input.mediaErrorName)) {
    if (input.camOn && input.micOn) return 'Camera or mic unavailable'
    if (input.camOn) return 'Camera unavailable'
    if (input.micOn) return 'Microphone unavailable'
  }

  if (input.mediaErrorName) {
    if (input.camOn && input.micOn) return 'Camera or mic unavailable'
    if (input.camOn) return 'Camera unavailable'
    if (input.micOn) return 'Microphone unavailable'
  }

  return input.camOn ? 'Camera unavailable' : 'Camera off'
}
