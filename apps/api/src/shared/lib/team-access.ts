import { prisma } from './prisma'

// Where-fragment matching items whose assignee belongs to a team the given user leads.
// Works for both Task and Blocker where-clauses (both expose an `assignedTo` user relation).
export function teamLedAssigneeWhere(userId: string) {
  return {
    assignedTo: { teamMemberships: { some: { team: { teamLeadId: userId, deletedAt: null } } } },
  }
}

// Imperative form for guards that already hold the item's assignee id.
export async function isTeamLeadOfUser(leadId: string, assigneeId: string): Promise<boolean> {
  const team = await prisma.team.findFirst({
    where: { teamLeadId: leadId, deletedAt: null, members: { some: { userId: assigneeId } } },
    select: { id: true },
  })
  return team !== null
}
