interface BuildArgs {
  title: string
  newStatus: string
  previousStatus: string
  lostReason: string | null | undefined
  lostNote: string | null | undefined
  previousLostReason: string | null
  previousLostNote: string | null
}

interface StatusActivity {
  description: string
  metadata: Record<string, unknown>
}

export function buildStatusActivity(args: BuildArgs): StatusActivity | null {
  const { title, newStatus, previousStatus, lostReason, lostNote } = args
  const { previousLostReason, previousLostNote } = args

  const isSameStatus = newStatus === previousStatus
  const lostFieldsChanged = lostReason !== previousLostReason || lostNote !== previousLostNote
  const reasonStatus = newStatus === 'LOST' || newStatus === 'SKIPPED'
  const previousReasonStatus = previousStatus === 'LOST' || previousStatus === 'SKIPPED'
  const isReasonEdit = reasonStatus && isSameStatus && lostFieldsChanged
  const isReasonExit = previousReasonStatus && !reasonStatus
  const isNoOp = isSameStatus && (!reasonStatus || !lostFieldsChanged)

  if (isNoOp) return null

  let description: string
  if (reasonStatus && !isReasonEdit) {
    const reason = lostReason ?? '—'
    const note = lostNote ? ` — "${lostNote}"` : ''
    description = `Marked opportunity "${title}" as ${newStatus} (${reason}${note})`
  } else if (isReasonEdit) {
    const reason = lostReason ?? '—'
    const note = lostNote ? ` — "${lostNote}"` : ''
    description = `Updated ${newStatus.toLowerCase()} reason for "${title}" (${reason}${note})`
  } else if (isReasonExit) {
    description = `Reopened "${title}" to ${newStatus} (cleared previous reason)`
  } else {
    description = `Changed opportunity "${title}" status to ${newStatus}`
  }

  const metadata: Record<string, unknown> = { previousStatus, newStatus }
  if (reasonStatus) {
    metadata.lostReason = lostReason ?? null
    metadata.lostNote = lostNote ?? null
    metadata.previousLostReason = previousLostReason
    metadata.previousLostNote = previousLostNote
  }
  if (isReasonExit) {
    metadata.previousLostReason = previousLostReason
    metadata.previousLostNote = previousLostNote
  }

  return { description, metadata }
}

interface SalesChannelChangeArgs {
  title: string
  previousId: string | null
  previousName: string | null
  newId: string | null
  newName: string | null
}

export function buildSalesChannelActivity(args: SalesChannelChangeArgs): StatusActivity | null {
  const { title, previousId, previousName, newId, newName } = args

  if ((previousId ?? null) === (newId ?? null)) return null

  let description: string
  if (!previousId && newId) {
    description = `Linked opportunity "${title}" to sales channel "${newName ?? newId}"`
  } else if (previousId && !newId) {
    description = `Unlinked opportunity "${title}" from sales channel "${previousName ?? previousId}"`
  } else {
    description = `Changed sales channel for "${title}" from "${previousName ?? previousId}" to "${newName ?? newId}"`
  }

  return {
    description,
    metadata: {
      previousSalesChannelId: previousId,
      previousSalesChannelName: previousName,
      newSalesChannelId: newId,
      newSalesChannelName: newName,
    },
  }
}
