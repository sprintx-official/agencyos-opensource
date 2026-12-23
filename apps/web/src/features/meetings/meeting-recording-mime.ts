export function normalizeMeetingRecordingMimeType(value: string | null | undefined): string {
  return value?.split(';', 1)[0]?.trim().toLowerCase() ?? ''
}
