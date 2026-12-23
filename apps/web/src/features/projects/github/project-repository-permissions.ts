export function canConfigureProjectRepositories(role: string | undefined): boolean {
  return role === 'OWNER' || role === 'BUILDER'
}

export function shouldShowProjectRepositories(role: string | undefined): boolean {
  return Boolean(role && role !== 'CLIENT')
}
