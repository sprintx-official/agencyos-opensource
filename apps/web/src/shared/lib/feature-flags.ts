const CLIENT_ALLOWED_PATHS = ['/tasks', '/vault', '/blockers', '/files', '/docs', '/me']

export function isClient(role?: string | null): boolean {
  return role === 'CLIENT'
}

export function isClientPathAllowed(pathname: string): boolean {
  return CLIENT_ALLOWED_PATHS.some((p) => pathname === p || pathname.startsWith(p + '/'))
}

export function isTaskCollaborationEnabled(): boolean {
  return import.meta.env.VITE_TASK_COLLABORATION_ENABLED === 'true'
}

export function isDocumentCollaborationEnabled(): boolean {
  return (
    import.meta.env.VITE_COLLABORATION_ENABLED === 'true' ||
    import.meta.env.VITE_TASK_COLLABORATION_ENABLED === 'true'
  )
}
