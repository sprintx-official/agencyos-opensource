import { Prisma } from '@prisma/client'
import type {
  JobOpeningDTO,
  JobOpeningStatus,
  PositionDTO,
  PositionSort,
  PositionStatus,
} from '@agencyos/types'
import { prisma, prismaHard } from '../../shared/lib/prisma'
import { ChecklistError } from '../_shared/checklist'
import { jobOpeningInclude, positionInclude, toJobOpeningDTO, toPositionDTO } from './hiring.dto'
import { isUniqueViolation } from '../_shared/prisma-errors'

export { ChecklistError as HiringError }

function parseDate(s: string): Date {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d))
}

// counts soft-deleted rows too; the ${...}::int cast stops Postgres picking SUBSTRING's regex overload (NULL max)
export async function nextJobCode(year = new Date().getFullYear()): Promise<string> {
  const prefix = `JO-${year}-`
  const rows = (await prisma.$queryRaw(
    Prisma.sql`SELECT MAX(CAST(SUBSTRING("jobCode" FROM ${prefix.length + 1}::int) AS INTEGER)) AS max
               FROM "job_openings"
               WHERE "jobCode" ~ ${'^' + prefix + '\\d+$'}`,
  )) as Array<{ max: number | null }>
  const next = (rows[0]?.max ?? 0) + 1
  return `${prefix}${String(next).padStart(3, '0')}`
}

interface CreatePositionInput {
  title: string
  description?: string
  department?: string
  location?: string
  status?: PositionStatus
}

export async function createPosition(
  createdById: string,
  input: CreatePositionInput,
): Promise<PositionDTO> {
  const created = await prisma.position.create({
    data: {
      title: input.title,
      description: input.description ?? null,
      department: input.department ?? null,
      location: input.location ?? null,
      status: input.status ?? undefined,
      createdById,
    },
    include: positionInclude,
  })
  return toPositionDTO(created)
}

interface UpdatePositionInput {
  title?: string
  description?: string | null
  department?: string | null
  location?: string | null
  status?: PositionStatus
}

export async function updatePosition(id: string, input: UpdatePositionInput): Promise<PositionDTO> {
  const existing = await prisma.position.findUnique({ where: { id }, select: { id: true } })
  if (!existing) throw new ChecklistError('NOT_FOUND', 'Position not found')

  const data: Prisma.PositionUpdateInput = {}
  if (input.title !== undefined) data.title = input.title
  if (input.description !== undefined) data.description = input.description
  if (input.department !== undefined) data.department = input.department
  if (input.location !== undefined) data.location = input.location
  if (input.status !== undefined) data.status = input.status

  await prisma.position.update({ where: { id }, data })
  const row = await prisma.position.findUnique({ where: { id }, include: positionInclude })
  return toPositionDTO(row!)
}

export async function deletePosition(id: string): Promise<{ id: string }> {
  const existing = await prisma.position.findUnique({ where: { id }, select: { id: true } })
  if (!existing) throw new ChecklistError('NOT_FOUND', 'Position not found')
  await prisma.position.delete({ where: { id } })
  return { id }
}

interface ListPositionsFilter {
  status?: PositionStatus
  sort?: PositionSort
  q?: string
}

const POSITION_ORDER_BY: Record<PositionSort, Prisma.PositionOrderByWithRelationInput[]> = {
  newest: [{ createdAt: 'desc' }],
  oldest: [{ createdAt: 'asc' }],
  name_asc: [{ title: 'asc' }],
  name_desc: [{ title: 'desc' }],
  status_active: [{ status: 'asc' }, { title: 'asc' }],
  status_inactive: [{ status: 'desc' }, { title: 'asc' }],
}

export async function listPositions(filter: ListPositionsFilter = {}): Promise<PositionDTO[]> {
  const where: Prisma.PositionWhereInput = {}
  if (filter.status) where.status = filter.status
  if (filter.q) {
    where.OR = [
      { title: { contains: filter.q, mode: 'insensitive' } },
      { department: { contains: filter.q, mode: 'insensitive' } },
      { location: { contains: filter.q, mode: 'insensitive' } },
    ]
  }

  const rows = await prisma.position.findMany({
    where,
    include: positionInclude,
    orderBy: POSITION_ORDER_BY[filter.sort ?? 'newest'],
  })
  return rows.map(toPositionDTO)
}

interface CreateJobOpeningInput {
  positionId: string
  jobCode?: string
  quantity?: number
  deadline?: string | null
  description?: string | null
  requirements?: string | null
  salaryRange?: string | null
  status?: JobOpeningStatus
}

export async function createJobOpening(
  createdById: string,
  input: CreateJobOpeningInput,
): Promise<JobOpeningDTO> {
  const position = await prisma.position.findUnique({
    where: { id: input.positionId },
    select: { id: true },
  })
  if (!position) throw new ChecklistError('VALIDATION', 'Selected position not found')

  const base = {
    positionId: input.positionId,
    quantity: input.quantity ?? undefined,
    deadline: input.deadline ? parseDate(input.deadline) : null,
    description: input.description ?? null,
    requirements: input.requirements ?? null,
    salaryRange: input.salaryRange ?? null,
    status: input.status ?? undefined,
    createdById,
  }
  const manual = input.jobCode?.trim()

  // Manual codes surface a friendly conflict; auto codes retry on the rare allocation race.
  for (let attempt = 0; attempt < 5; attempt++) {
    const jobCode = manual ?? (await nextJobCode())
    try {
      const created = await prisma.jobOpening.create({
        data: { jobCode, ...base },
        include: jobOpeningInclude,
      })
      return toJobOpeningDTO(created)
    } catch (err) {
      if (!isUniqueViolation(err)) throw err
      if (manual) {
        // @unique spans soft-deleted rows; prismaHard tells live and deleted clashes apart
        const clash = await prismaHard.jobOpening.findUnique({
          where: { jobCode: manual },
          select: { deletedAt: true },
        })
        if (clash?.deletedAt) {
          throw new ChecklistError(
            'CONFLICT',
            `Job code "${manual}" belonged to a deleted job opening and can't be reused. Please choose a different code.`,
          )
        }
        throw new ChecklistError('CONFLICT', `Job code "${manual}" is already in use`)
      }
    }
  }
  throw new ChecklistError('CONFLICT', 'Could not allocate a unique job code, please retry')
}

interface UpdateJobOpeningInput {
  positionId?: string
  quantity?: number
  deadline?: string | null
  description?: string | null
  requirements?: string | null
  salaryRange?: string | null
  status?: JobOpeningStatus
}

export async function updateJobOpening(
  id: string,
  input: UpdateJobOpeningInput,
): Promise<JobOpeningDTO> {
  const existing = await prisma.jobOpening.findUnique({ where: { id }, select: { id: true } })
  if (!existing) throw new ChecklistError('NOT_FOUND', 'Job opening not found')

  if (input.positionId !== undefined) {
    const position = await prisma.position.findUnique({
      where: { id: input.positionId },
      select: { id: true },
    })
    if (!position) throw new ChecklistError('VALIDATION', 'Selected position not found')
  }

  const data: Prisma.JobOpeningUpdateInput = {}
  if (input.positionId !== undefined) data.position = { connect: { id: input.positionId } }
  if (input.quantity !== undefined) data.quantity = input.quantity
  if (input.deadline !== undefined)
    data.deadline = input.deadline ? parseDate(input.deadline) : null
  if (input.description !== undefined) data.description = input.description
  if (input.requirements !== undefined) data.requirements = input.requirements
  if (input.salaryRange !== undefined) data.salaryRange = input.salaryRange
  if (input.status !== undefined) data.status = input.status

  await prisma.jobOpening.update({ where: { id }, data })
  return getJobOpening(id)
}

export async function deleteJobOpening(id: string): Promise<{ id: string }> {
  const existing = await prisma.jobOpening.findUnique({ where: { id }, select: { id: true } })
  if (!existing) throw new ChecklistError('NOT_FOUND', 'Job opening not found')
  await prisma.jobOpening.delete({ where: { id } })
  return { id }
}

interface ListJobOpeningsFilter {
  status?: JobOpeningStatus
  positionId?: string
  q?: string
}

export async function listJobOpenings(filter: ListJobOpeningsFilter): Promise<JobOpeningDTO[]> {
  const where: Prisma.JobOpeningWhereInput = {}
  if (filter.status) where.status = filter.status
  if (filter.positionId) where.positionId = filter.positionId
  if (filter.q) {
    where.OR = [
      { jobCode: { contains: filter.q, mode: 'insensitive' } },
      { position: { title: { contains: filter.q, mode: 'insensitive' } } },
    ]
  }

  const rows = await prisma.jobOpening.findMany({
    where,
    include: jobOpeningInclude,
    orderBy: { createdAt: 'desc' },
  })
  return rows.map(toJobOpeningDTO)
}

export async function getJobOpening(id: string): Promise<JobOpeningDTO> {
  const row = await prisma.jobOpening.findUnique({ where: { id }, include: jobOpeningInclude })
  if (!row) throw new ChecklistError('NOT_FOUND', 'Job opening not found')
  return toJobOpeningDTO(row)
}

export * from './hiring-candidates.service'
export * from './hiring-questions.service'
