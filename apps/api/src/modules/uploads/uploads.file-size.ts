const MAX_POSTGRES_INTEGER = 2_147_483_647

export function boundedAttachmentFileSize(fileSize: number): number {
  return Math.min(fileSize, MAX_POSTGRES_INTEGER)
}

export function numericAttachmentFileSize(
  exactFileSize: string | null | undefined,
  fallback: number,
): number {
  if (!exactFileSize) return fallback
  const parsed = Number(exactFileSize)
  return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : fallback
}

export function projectAttachmentFileSize<
  T extends { fileSize: number; exactFileSize?: string | null },
>(attachment: T): Omit<T, 'exactFileSize'> {
  const { exactFileSize, ...rest } = attachment
  return {
    ...rest,
    fileSize: numericAttachmentFileSize(exactFileSize, attachment.fileSize),
  }
}
