export function titleSaveData(title: string): { title: string } {
  return { title }
}

export function bodySaveData(
  content: string,
  collaborationEnabled: boolean,
): { content: string } | null {
  return collaborationEnabled ? null : { content }
}
