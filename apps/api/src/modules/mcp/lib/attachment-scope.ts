type AccountWhere = Record<string, unknown>

export function buildAccountSourceFilters(
  account: AccountWhere,
  scope: 'all' | 'conversations' | 'projects' | 'deliverables' | 'tasks' | 'docs',
): Record<string, unknown>[] {
  const direct = 'id' in account ? { accountId: account.id } : { account }
  const out: Record<string, unknown>[] = []
  if (scope === 'conversations' || scope === 'all') {
    out.push({ message: { conversation: direct } })
  }
  if (scope === 'projects' || scope === 'all') {
    out.push({ project: direct })
  }
  if (scope === 'deliverables' || scope === 'all') {
    out.push({ deliverable: { project: direct } })
  }
  if (scope === 'tasks' || scope === 'all') {
    out.push({
      task: { OR: [direct, { project: direct }, { deliverable: { project: direct } }] },
    })
  }
  if (scope === 'docs' || scope === 'all') {
    out.push({
      doc: { OR: [direct, { project: direct }, { deliverable: { project: direct } }] },
    })
  }
  if (scope === 'all') out.push(direct)
  return out
}
