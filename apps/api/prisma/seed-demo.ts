/**
 * Demo data for local testing: `pnpm db:seed:demo`, after `pnpm db:seed`.
 *
 * All names are invented and all addresses are on example.com. Row ids are derived
 * from stable keys and inserted with `skipDuplicates`, so re-running only adds what
 * is missing (for example, attendance for days that have passed since the last run).
 */
import path from 'node:path'
import { createHash } from 'node:crypto'
import { deflateSync, crc32 } from 'node:zlib'
import dotenv from 'dotenv'
dotenv.config({ path: path.resolve(__dirname, '../../../.env') })
dotenv.config({ path: path.resolve(__dirname, '../../../.env.dev') })

import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3'
import { Prisma, PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import bcrypt from 'bcrypt'
import pino from 'pino'

const log = pino()

function assertLocalTarget(): { databaseUrl: string; password: string } {
  const { DATABASE_URL, DEMO_USER_PASSWORD, NODE_ENV } = process.env
  if (NODE_ENV === 'production') throw new Error('Demo seed refuses to run in production')
  if (!DATABASE_URL) throw new Error('DATABASE_URL is required')
  const url = new URL(DATABASE_URL)
  // libpq-style `?host=` overrides the URL authority.
  const host = url.searchParams.get('host') ?? url.hostname
  if (!['localhost', '127.0.0.1', '[::1]'].includes(host) && !host.startsWith('/')) {
    throw new Error(`Demo seed only runs against a local database, not "${host}"`)
  }
  if (!DEMO_USER_PASSWORD || DEMO_USER_PASSWORD.length < 12) {
    throw new Error('Set DEMO_USER_PASSWORD (at least 12 characters) for the demo logins')
  }
  return { databaseUrl: DATABASE_URL, password: DEMO_USER_PASSWORD }
}

const { databaseUrl, password } = assertLocalTarget()
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) })

function id(key: string): string {
  const h = createHash('sha1').update(`agencyos-demo:${key}`).digest('hex')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`
}

const now = new Date()
/** Local wall-clock time `offset` days from today. */
function at(offset: number, hour = 12, minute = 0): Date {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset, hour, minute)
}
/** Value for a `@db.Date` column. */
function day(offset: number): Date {
  const d = at(offset)
  return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()))
}
const isWeekend = (offset: number) => [0, 6].includes(at(offset).getDay())
const dayKey = (offset: number) => day(offset).toISOString().slice(0, 10)
const pick = <T>(list: readonly T[], i: number): T => list[i % list.length]!
const range = (n: number) => Array.from({ length: n }, (_, i) => i)

async function insert<T>(
  model: { createMany(args: { data: T[]; skipDuplicates: boolean }): Promise<{ count: number }> },
  data: T[],
) {
  if (data.length) await model.createMany({ data, skipDuplicates: true })
}

// ─── Files ──────────────────────────────────────────────

function png(r: number, g: number, b: number): Buffer {
  const size = 320
  const chunk = (type: string, body: Buffer) => {
    const head = Buffer.alloc(4)
    head.writeUInt32BE(body.length)
    const tagged = Buffer.concat([Buffer.from(type), body])
    const tail = Buffer.alloc(4)
    tail.writeUInt32BE(crc32(tagged))
    return Buffer.concat([head, tagged, tail])
  }
  const header = Buffer.alloc(13)
  header.writeUInt32BE(size, 0)
  header.writeUInt32BE(size, 4)
  header.set([8, 2, 0, 0, 0], 8)
  const row = Buffer.concat([Buffer.from([0]), Buffer.from(range(size).flatMap(() => [r, g, b]))])
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(Buffer.concat(range(size).map(() => row)))),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

const s3 = new S3Client({
  region: 'auto',
  endpoint: process.env.R2_ENDPOINT,
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY_ID ?? '',
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY ?? '',
  },
  maxAttempts: 1,
})
let storageWorks = true

/** Returns false when storage is unavailable, so no row points at a missing object. */
async function upload(key: string, body: Buffer, contentType: string): Promise<boolean> {
  if (!storageWorks) return false
  try {
    await s3.send(
      new PutObjectCommand({
        Bucket: process.env.R2_BUCKET_NAME,
        Key: key,
        Body: body,
        ContentType: contentType,
      }),
    )
    return true
  } catch (err) {
    storageWorks = false
    log.warn({ err }, 'storage unavailable; skipping files')
    return false
  }
}

// ─── People ─────────────────────────────────────────────

const PEOPLE = [
  ['owner', 'Olivia', 'Stone', 'OWNER', 'Managing Director'],
  ['bdm', 'Marcus', 'Reed', 'BD_MANAGER', 'Sales Manager'],
  ['bd', 'Priya', 'Lane', 'BD', 'Business Developer'],
  ['intern', 'Theo', 'Park', 'BD_INTERN', 'Sales Intern'],
  ['lead', 'Nadia', 'Cole', 'TEAM_LEAD', 'Engineering Lead'],
  ['lead2', 'Victor', 'Hale', 'TEAM_LEAD', 'Design Lead'],
  ['hr', 'Hana', 'Brooks', 'HR', 'People Manager'],
  ['builder', 'Ben', 'Carter', 'BUILDER', 'Full Stack Developer'],
  ['builder2', 'Sara', 'Quinn', 'BUILDER', 'Frontend Developer'],
  ['builder3', 'Omar', 'Vale', 'BUILDER', 'Backend Developer'],
  ['builder4', 'Lena', 'Frost', 'BUILDER', 'Product Designer'],
  ['builder5', 'Ivan', 'Moss', 'BUILDER', 'QA Engineer'],
  ['builder6', 'Maximiliana', 'Featherstonehaugh-Worthington', 'BUILDER', 'Developer'],
  ['builder7', 'Kai', 'North', 'BUILDER', 'DevOps Engineer'],
  ['former', 'Rita', 'Gale', 'BUILDER', 'Developer'],
  ['client', 'Clara', 'Finch', 'CLIENT', 'Client contact'],
] as const

type Key = (typeof PEOPLE)[number][0]
const email = (key: Key) => `demo.${key}@example.com`
const TEAM_1: Key[] = ['builder', 'builder2', 'builder3', 'builder5']
const TEAM_2: Key[] = ['builder4', 'builder6', 'builder7']
const BUILDERS: Key[] = [...TEAM_1, ...TEAM_2]
const STAFF = PEOPLE.map((p) => p[0]).filter((k) => k !== 'client' && k !== 'former')

async function main() {
  const admin = await db.user.findUnique({
    where: { email: (process.env.SEED_ADMIN_EMAIL ?? '').trim().toLowerCase() },
  })
  if (!admin) throw new Error('Run `pnpm db:seed` first: the SEED_ADMIN_EMAIL user is missing')

  const shiftDay = id('shift:day')
  const shiftLate = id('shift:late')
  await insert(db.shift, [
    { id: shiftDay, name: 'Day shift', startTime: '09:00', endTime: '18:00', graceMinutes: 15 },
    { id: shiftLate, name: 'Late shift', startTime: '13:00', endTime: '22:00', graceMinutes: 10 },
  ])

  const passwordHash = await bcrypt.hash(password, 12)
  await insert(
    db.user,
    PEOPLE.map(([key, firstName, lastName, role, designation]) => ({
      id: id(`user:${key}`),
      email: email(key),
      passwordHash,
      firstName,
      lastName,
      role,
      designation,
      phone: '+1 555 0100',
      status: key === 'former' ? ('INACTIVE' as const) : ('ACTIVE' as const),
      shiftId: role === 'CLIENT' ? null : TEAM_2.includes(key) ? shiftLate : shiftDay,
      hideFinance: key === 'builder3',
      attendanceTracked: role !== 'CLIENT' && role !== 'OWNER',
    })),
  )
  // Re-running restores the demo password without touching anything else.
  const stored = await db.user.findMany({
    where: { email: { in: PEOPLE.map((p) => email(p[0])) } },
    select: { id: true, email: true },
  })
  await db.user.updateMany({
    where: { id: { in: stored.map((u) => u.id) } },
    data: { passwordHash },
  })
  const u = (key: Key) => stored.find((s) => s.email === email(key))!.id
  const me = admin.id
  await db.user.updateMany({ where: { id: me, shiftId: null }, data: { shiftId: shiftDay } })
  await db.user.updateMany({
    where: { id: { in: TEAM_1.map(u) } },
    data: { teamLeadId: u('lead') },
  })
  await db.user.updateMany({
    where: { id: { in: TEAM_2.map(u) } },
    data: { teamLeadId: u('lead2') },
  })

  await insert(db.team, [
    { id: id('team:1'), name: 'Platform team', teamLeadId: u('lead'), createdById: me },
    { id: id('team:2'), name: 'Design and growth', teamLeadId: u('lead2'), createdById: me },
  ])
  await insert(db.teamMember, [
    ...TEAM_1.map((k) => ({ teamId: id('team:1'), userId: u(k) })),
    ...TEAM_2.map((k) => ({ teamId: id('team:2'), userId: u(k) })),
  ])

  // ─── Sales channels ───────────────────────────────────
  const channels = [
    ['Fiverr main profile', 'PROFILE', 'FIVERR', 'ACTIVE'],
    ['Fiverr web app gig', 'GIG', 'FIVERR', 'ACTIVE'],
    ['Fiverr design gig', 'GIG', 'FIVERR', 'PAUSED'],
    ['Upwork agency profile', 'PROFILE', 'UPWORK', 'ACTIVE'],
    ['Website landing page', 'LANDING_PAGE', 'WEBSITE', 'ACTIVE'],
    ['LinkedIn ads', 'AD_CAMPAIGN', 'LINKEDIN', 'ARCHIVED'],
  ] as const
  await insert(
    db.salesChannel,
    channels.map(([name, type, platform, status], i) => ({
      id: id(`channel:${i}`),
      name,
      type,
      platform,
      status,
      ownerId: u(i % 2 ? 'bd' : 'bdm'),
      isPromoted: i < 2,
      url: 'https://example.com/profile',
      createdById: me,
    })),
  )
  await insert(
    db.channelAnalytics,
    channels.flatMap((_, c) =>
      range(30).map((d) => ({
        channelId: id(`channel:${c}`),
        date: day(-d),
        impressions: d === 5 ? 0 : 400 + (((c + 2) * d * 37) % 900),
        clicks: d === 5 ? 0 : 20 + (((c + 3) * d * 7) % 80),
        conversions: (c + d) % 5,
        spend: c === 5 ? 25 : 0,
        createdById: me,
      })),
    ),
  )

  // ─── Accounts, contacts, opportunities ────────────────
  const COMPANY_A = [
    'Aster',
    'Birch',
    'Cobalt',
    'Delta',
    'Ember',
    'Fjord',
    'Gable',
    'Harbor',
    'Indigo',
    'Juniper',
  ]
  const COMPANY_B = ['Analytics', 'Bakery', 'Clinic', 'Logistics', 'Studios', 'Labs']
  const ACCOUNT_STATUS = [
    'PROSPECT',
    'INQUIRY',
    'CONTACTED',
    'ENGAGED',
    'ACTIVE',
    'INACTIVE',
    'CHURNED',
    'LOST',
  ] as const
  const COUNTRIES = [
    'United States',
    'United Kingdom',
    'Germany',
    'Canada',
    'Australia',
    'United Arab Emirates',
    'Netherlands',
  ]
  const OWNERS = [me, u('bd'), u('bdm'), u('intern')]
  const accountName = (i: number) =>
    i === 59
      ? 'The Extraordinarily Long Named International Cooperative for Sustainable Widget Distribution'
      : `${pick(COMPANY_A, i)} ${pick(COMPANY_B, Math.floor(i / COMPANY_A.length) + i)}`
  const accountIds = range(60).map((i) => id(`account:${i}`))
  await insert(
    db.account,
    accountIds.map((accountId, i) => {
      const status = pick(ACCOUNT_STATUS, i)
      const fiverr = i % 3 !== 2
      return {
        id: accountId,
        name: accountName(i),
        email: `hello${i}@example.com`,
        phone: i % 5 ? '+1 555 0142' : null,
        status,
        platforms: fiverr ? (['FIVERR', 'EMAIL'] as const).slice() : (['UPWORK'] as const).slice(),
        notes: i % 4 ? 'Prefers written updates twice a week.' : null,
        country: pick(COUNTRIES, i),
        source: fiverr ? 'Fiverr inbox' : 'Upwork',
        direction: i % 7 === 3 ? ('OUTBOUND' as const) : ('INBOUND' as const),
        salesChannelId: id(`channel:${fiverr ? i % 3 : 3}`),
        estimatedValue: i % 11 === 0 ? 0 : 500 + (i % 13) * 750,
        lastContactDate: at(-(i % 40)),
        contactedAt: at(-(i % 40) - 2),
        nextStep: i % 2 ? 'Send revised proposal' : null,
        nextStepDueAt: i % 2 ? at((i % 14) - 5) : null,
        links: [{ kind: 'website', url: 'https://example.com' }],
        lostReason: status === 'LOST' ? ('LOW_BUDGET' as const) : null,
        createdById: me,
        primaryOwnerId: pick(OWNERS, i),
        createdAt: at(-((i * 3) % 170)),
        lastActivityAt: at(-(i % 30)),
      }
    }),
  )
  await insert(
    db.accountAssignment,
    accountIds.map((accountId, i) => ({ accountId, userId: pick(OWNERS, i) })),
  )
  const FIRST = ['Alex', 'Jamie', 'Morgan', 'Riley', 'Casey', 'Jordan', 'Sam']
  await insert(
    db.accountContact,
    accountIds.flatMap((accountId, i) =>
      range(i % 3 === 0 ? 3 : 1).map((c) => ({
        id: id(`contact:${i}:${c}`),
        accountId,
        name: `${pick(FIRST, i + c)} ${pick(['Ash', 'Byrne', 'Cruz', 'Dale'], i + c)}`,
        email: `contact${i}.${c}@example.com`,
        role: pick(['Founder', 'Product Manager', 'CTO'], c),
        isPrimary: c === 0,
      })),
    ),
  )
  await insert(db.tag, [
    { id: id('tag:priority'), name: 'demo-priority', color: '#ef4444' },
    { id: id('tag:retainer'), name: 'demo-retainer', color: '#22c55e' },
    { id: id('tag:design'), name: 'demo-design', color: '#8b5cf6' },
    { id: id('tag:backend'), name: 'demo-backend', color: '#3b82f6' },
  ])
  const tagIds = (await db.tag.findMany({ where: { name: { startsWith: 'demo-' } } })).map(
    (t) => t.id,
  )
  await insert(
    db.accountTag,
    accountIds
      .filter((_, i) => i % 3 === 0)
      .map((accountId, i) => ({ accountId, tagId: pick(tagIds, i) })),
  )

  const OPP_STATUS = [
    'INBOX',
    'PURSUING',
    'APPLIED',
    'INTERVIEWING',
    'WON',
    'LOST',
    'SKIPPED',
    'ARCHIVED',
    'NEW',
    'IN_PROGRESS',
  ] as const
  const WORK = [
    'Marketing site rebuild',
    'Mobile booking app',
    'Internal dashboard',
    'Checkout redesign',
    'API integration',
    'Data pipeline',
    'Brand refresh',
  ]
  await insert(
    db.opportunity,
    range(70).map((i) => {
      const status = pick(OPP_STATUS, i)
      const account = i % 60
      return {
        id: id(`opp:${i}`),
        title: `${pick(WORK, i)} for ${accountName(account)}`,
        description: i % 9 === 0 ? '' : 'Client wants a fixed-price estimate and a delivery plan.',
        type: pick(['JOB', 'INBOUND_INQUIRY', 'OUTBOUND_INQUIRY'] as const, i),
        status,
        platform: account % 3 !== 2 ? ('FIVERR' as const) : ('UPWORK' as const),
        postedAt: at(-((i * 2) % 120)),
        createdAt: at(-((i * 2) % 120)),
        budget: i % 12 === 0 ? 0 : 300 + (i % 17) * 400,
        budgetType: 'FIXED',
        deliveryDays: 7 + (i % 30),
        techStack: ['React', 'Node.js'].slice(0, 1 + (i % 2)),
        accountId: accountIds[account],
        assignedToId: pick(OWNERS, i),
        salesChannelId: id(`channel:${account % 3 !== 2 ? account % 3 : 3}`),
        lostReason:
          status === 'LOST' ? pick(['NO_REPLY', 'LOW_BUDGET', 'WENT_ELSEWHERE'] as const, i) : null,
      }
    }),
  )
  await insert(
    db.opportunityComment,
    range(20).map((i) => ({
      id: id(`oppcomment:${i}`),
      opportunityId: id(`opp:${i}`),
      authorId: pick(OWNERS, i),
      content: 'Asked two scoping questions, waiting on their reply.',
    })),
  )

  // ─── Projects and deliverables ────────────────────────
  const PROJECT_STATUS = [
    'PENDING',
    'IN_PROGRESS',
    'REVIEW',
    'COMPLETED',
    'ON_HOLD',
    'CANCELLED',
  ] as const
  const projectIds = range(18).map((i) => id(`project:${i}`))
  const projectName = (i: number) => `${pick(WORK, i)} - ${accountName(i)}`
  const teamOf = (i: number) => (i % 2 ? TEAM_2 : TEAM_1)
  const leadOf = (i: number) => (i % 2 ? 'lead2' : 'lead')
  await insert(
    db.project,
    projectIds.map((projectId, i) => ({
      id: projectId,
      name: projectName(i),
      accountId: accountIds[i]!,
      status: pick(PROJECT_STATUS, i + 1),
      description: i % 5 === 4 ? '' : 'Scope, milestones and delivery notes for this engagement.',
      createdById: me,
      createdAt: at(-150 + i * 7),
    })),
  )
  const members = (
    i: number,
  ): Array<[string, 'LEAD_BUILDER' | 'SUPPORTING_BUILDER' | 'BD' | 'CLIENT' | 'OBSERVER']> => [
    [u(leadOf(i)), 'LEAD_BUILDER'],
    ...teamOf(i).map((k): [string, 'SUPPORTING_BUILDER'] => [u(k), 'SUPPORTING_BUILDER']),
    [u('bd'), 'BD'],
    [me, 'OBSERVER'],
    ...(i === 0 ? ([[u('client'), 'CLIENT']] as Array<[string, 'CLIENT']>) : []),
  ]
  await insert(
    db.projectMember,
    projectIds.flatMap((projectId, i) =>
      members(i).map(([userId, role]) => ({ projectId, userId, role, assignedById: me })),
    ),
  )
  await db.user.updateMany({ where: { id: u('client') }, data: { accountId: accountIds[0] } })
  await insert(db.clientChatContact, [{ clientUserId: u('client'), teamUserId: u('bd') }])

  const D_STATUS = [
    'PENDING',
    'IN_PROGRESS',
    'IN_REVIEW',
    'COMPLETED',
    'ON_HOLD',
    'CANCELLED',
  ] as const
  const deliverables = projectIds.flatMap((projectId, p) =>
    range(3).map((n) => {
      const i = p * 3 + n
      const status = i % 2 === 0 ? ('COMPLETED' as const) : pick(D_STATUS, i)
      const done = status === 'COMPLETED' ? -((i * 5) % 160) : null
      return {
        id: id(`deliverable:${p}:${n}`),
        projectId,
        name: pick(['Discovery and wireframes', 'First release', 'Polish and handover'], n),
        description: n === 2 ? null : 'Agreed scope for this milestone.',
        status,
        order: n,
        startDate: at((done ?? 0) - 20),
        endDate: at(done ?? 10 + n * 7),
        completedAt: done === null ? null : at(done),
        actualDeliveredOn: done === null ? null : at(done),
        bookingMonth: at((done ?? 0) - 20),
        orderAcceptedOn: at((done ?? 0) - 20),
        internalDeadline: at((done ?? 5) - 2),
        realDeadline: at(done ?? 10),
        assignedToId: u(pick(teamOf(p), n)),
        billingType: n === 1 ? ('HOURLY' as const) : ('FIXED' as const),
        budget: i % 13 === 0 ? 0 : 600 + (i % 9) * 450,
        tip: i % 6 === 0 ? 50 : null,
        hourlyRate: n === 1 ? 35 : null,
        budgetHours: n === 1 ? 40 : null,
        salesChannelId: id(`channel:${p % 3 !== 2 ? p % 3 : 3}`),
        platformOrderId: `DEMO-${1000 + i}`,
        orderType: pick(['NEW', 'REPEAT', 'RETAINER'] as const, i),
        clientRating: status === 'COMPLETED' && i % 4 ? 5 - (i % 2) : null,
        createdAt: at((done ?? 0) - 21),
      }
    }),
  )
  await insert(db.deliverable, deliverables)
  await insert(
    db.deliveryLog,
    deliverables
      .filter((d) => d.status === 'COMPLETED')
      .map((d) => ({
        id: id(`deliverylog:${d.id}`),
        deliverableId: d.id,
        deliveredById: d.assignedToId,
        deliveredAt: d.completedAt!,
        notes: 'Delivered to the client.',
      })),
  )

  // ─── Tasks ────────────────────────────────────────────
  const T_STATUS = ['TODO', 'IN_PROGRESS', 'IN_REVIEW', 'DONE'] as const
  const VERBS = ['Build', 'Fix', 'Review', 'Design', 'Document', 'Test', 'Deploy']
  const THINGS = [
    'login form',
    'billing summary',
    'search filters',
    'onboarding email',
    'image uploader',
    'settings page',
    'export job',
    'navigation menu',
  ]
  const tasks = range(180).map((i) => {
    const p = i % projectIds.length
    const status = pick(T_STATUS, i)
    const due = i % 10 === 9 ? null : status === 'DONE' ? -(i % 40) : (i % 24) - 9
    const bug = i % 8 === 1
    return {
      id: id(`task:${i}`),
      title:
        i === 7
          ? 'Investigate why the extremely verbose nightly reconciliation report occasionally renders half of its columns off screen on narrow devices'
          : `${pick(VERBS, i)} ${pick(THINGS, i * 3 + p)} ${i}`,
      description:
        i % 6 === 5 ? null : '<p>Acceptance: works on desktop and phone, with tests.</p>',
      status,
      priority: pick(['LOW', 'MEDIUM', 'HIGH'] as const, i + Math.floor(i / 4)),
      type: bug
        ? ('BUG' as const)
        : pick(['TASK', 'CLIENT_REQUEST', 'SUPPORT'] as const, i % 17 ? 0 : i),
      dueDate: due === null ? null : at(due, 17),
      startDate: due === null ? null : at(due - 4, 9),
      timeEstimate: i % 15 === 0 ? 0 : 1 + (i % 8),
      isRecurring: i % 20 === 4,
      recurringInterval: i % 20 === 4 ? pick(['DAILY', 'WEEKLY', 'MONTHLY'] as const, i) : null,
      assignedToId: i % 31 === 0 ? me : u(pick(teamOf(p), Math.floor(i / projectIds.length))),
      assignedById: u(leadOf(p)),
      projectId: projectIds[p]!,
      accountId: accountIds[p]!,
      deliverableId: id(`deliverable:${p}:${i % 3}`),
      completedAt: status === 'DONE' ? at(-(i % 40), 16) : null,
      stepsToReproduce: bug ? 'Open the page, submit the form twice.' : null,
      createdAt: at(-(i % 60) - 1),
    }
  })
  await insert(db.task, tasks)
  await insert(
    db.taskChecklistItem,
    tasks
      .filter((_, i) => i % 3 === 0)
      .flatMap((t) =>
        ['Write the change', 'Add tests', 'Get a review'].map((title, order) => ({
          id: id(`check:${t.id}:${order}`),
          taskId: t.id,
          title,
          order,
          isCompleted: order === 0 || t.status === 'DONE',
        })),
      ),
  )
  await insert(
    db.taskTag,
    tasks.filter((_, i) => i % 4 === 0).map((t, i) => ({ taskId: t.id, tagId: pick(tagIds, i) })),
  )
  await insert(
    db.taskComment,
    tasks
      .filter((_, i) => i % 5 === 0)
      .flatMap((t, i) => [
        {
          id: id(`comment:${t.id}:0`),
          taskId: t.id,
          authorId: t.assignedById,
          content: 'Can you share a first pass today?',
          createdAt: at(-2, 10),
        },
        {
          id: id(`comment:${t.id}:1`),
          taskId: t.id,
          authorId: t.assignedToId,
          content: i % 2 ? 'Done, please review.' : 'Working on it now.',
          createdAt: at(-1, 11),
        },
      ]),
  )
  await insert(
    db.taskCommentReaction,
    tasks
      .filter((_, i) => i % 10 === 0)
      .map((t) => ({ commentId: id(`comment:${t.id}:1`), userId: me, emoji: '👍' })),
  )
  await insert(
    db.timeEntry,
    tasks
      .filter((t) => t.status !== 'TODO')
      .map((t, i) => ({
        id: id(`time:${t.id}`),
        taskId: t.id,
        projectId: t.projectId,
        deliverableId: t.deliverableId,
        userId: t.assignedToId,
        hours: i % 25 === 0 ? 0 : 0.5 + (i % 6),
        date: day(-(i % 45)),
        description: i % 4 ? 'Implementation work' : null,
      })),
  )
  await insert(
    db.blocker,
    range(14).map((i) => ({
      id: id(`blocker:${i}`),
      title: pick(
        [
          'Waiting for brand assets',
          'Staging credentials missing',
          'Client sign-off pending',
          'Payment gateway review',
        ],
        i,
      ),
      description: 'Raised during the daily check-in.',
      blockerFrom: 'Client',
      status: pick(['PENDING', 'IN_PROGRESS', 'RESOLVED'] as const, i),
      dueDate: at((i % 9) - 3, 17),
      assignedToId: i % 4 === 0 ? me : u(pick(BUILDERS, i)),
      assignedById: u('lead'),
      projectId: projectIds[i]!,
      accountId: accountIds[i]!,
      resolvedAt: i % 3 === 2 ? at(-1) : null,
    })),
  )

  // ─── Chat ─────────────────────────────────────────────
  type Conv = {
    key: string
    type: 'PROJECT_CHAT' | 'CHANNEL' | 'DIRECT' | 'IMPORTED'
    title: string | null
    members: string[]
    projectId?: string
    accountId?: string
    count: number
  }
  const everyone = [me, ...STAFF.map(u)]
  const convs: Conv[] = [
    ...projectIds.map(
      (projectId, i): Conv => ({
        key: `project:${i}`,
        type: 'PROJECT_CHAT',
        title: projectName(i),
        members: members(i).map((m) => m[0]),
        projectId,
        count: i === 0 ? 60 : 8,
      }),
    ),
    { key: 'general', type: 'CHANNEL', title: 'general', members: everyone, count: 45 },
    { key: 'random', type: 'CHANNEL', title: 'watercooler', members: everyone, count: 12 },
    {
      key: 'standup',
      type: 'CHANNEL',
      title: 'daily-standup',
      members: [me, u('lead'), ...TEAM_1.map(u)],
      count: 10,
    },
    ...(['builder', 'lead', 'bd', 'hr'] as Key[]).map(
      (k): Conv => ({ key: `dm:${k}`, type: 'DIRECT', title: null, members: [me, u(k)], count: 9 }),
    ),
    { key: 'dm:team', type: 'DIRECT', title: null, members: [u('builder'), u('lead')], count: 6 },
    ...range(6).map(
      (i): Conv => ({
        key: `account:${i}`,
        type: 'IMPORTED',
        title: `${accountName(i)} thread`,
        members: [me, u('bd')],
        accountId: accountIds[i],
        count: 6,
      }),
    ),
  ]
  const LINES = [
    'Morning! I pushed the latest changes to staging.',
    'Can someone check the layout on a small screen?',
    'The client liked the second option.',
    'I will pick that up after lunch.',
    'Release notes are in the project docs.',
    'Blocked on the API key, asking now.',
    'Nice work, that looks much cleaner.',
  ]
  await insert(
    db.conversation,
    convs.map((c) => ({
      id: id(`conv:${c.key}`),
      type: c.type,
      title: c.title,
      projectId: c.projectId ?? null,
      accountId: c.accountId ?? null,
      platform:
        c.type === 'DIRECT'
          ? ('DIRECT' as const)
          : c.type === 'IMPORTED'
            ? ('FIVERR' as const)
            : ('INTERNAL' as const),
      createdById: me,
    })),
  )
  await insert(
    db.conversationMember,
    convs.flatMap((c) =>
      c.members.map((userId) => ({ conversationId: id(`conv:${c.key}`), userId, addedById: me })),
    ),
  )
  const existing = new Set(
    (
      await db.message.findMany({
        where: { conversationId: { in: convs.map((c) => id(`conv:${c.key}`)) } },
        select: { id: true },
      })
    ).map((m) => m.id),
  )
  for (const c of convs) {
    const conversationId = id(`conv:${c.key}`)
    const fresh = range(c.count).filter((n) => !existing.has(id(`msg:${c.key}:${n}`)))
    if (!fresh.length) continue
    // Sequence numbers continue from whatever has been sent through the app.
    const { msgSeq } = await db.conversation.update({
      where: { id: conversationId },
      data: { msgSeq: { increment: fresh.length } },
      select: { msgSeq: true },
    })
    const first = Number(msgSeq) - fresh.length + 1
    const imported = c.type === 'IMPORTED'
    await insert(
      db.message,
      fresh.map((n, offset) => {
        const sender = pick(
          c.members.filter((m) => c.key.startsWith('dm') || m !== u('client')),
          n,
        )
        const fromClient = imported && n % 2 === 0
        const mention = c.key === 'general' && n === c.count - 2
        const threadRoot = c.key === 'general' && n === 3
        const reply = c.key === 'general' && n > 3 && n <= 6
        return {
          id: id(`msg:${c.key}:${n}`),
          conversationId,
          senderType: fromClient ? ('CLIENT_CONTACT' as const) : ('TEAM_MEMBER' as const),
          senderId: fromClient ? null : sender,
          accountContactId: fromClient ? id(`contact:${c.key.split(':')[1]}:0`) : null,
          accountId: c.accountId ?? null,
          projectId: c.projectId ?? null,
          content: mention
            ? '@Admin User can you confirm the release window?'
            : pick(LINES, n + c.key.length),
          platform: imported ? ('FIVERR' as const) : ('INTERNAL' as const),
          sentAt: at(n >= c.count - 4 ? -1 : -5, 9, n),
          // Unread counts compare createdAt with the read cursor.
          createdAt: at(n >= c.count - 4 ? -1 : -5, 9, n),
          metadata: mention ? { mentions: { userIds: [me] } } : {},
          serverSeq: BigInt(first + offset),
          updatedSeq: BigInt(first + offset),
          parentMessageId: reply ? id(`msg:${c.key}:3`) : null,
          threadReplyCount: threadRoot ? 3 : 0,
          lastThreadReplyAt: threadRoot ? at(-5, 9, 6) : null,
          isPinned: n === 1,
          pinnedAt: n === 1 ? at(-4) : null,
          pinnedById: n === 1 ? me : null,
        }
      }),
    )
    // Leave the last four messages of the general channel and direct messages unread.
    const unread = c.key === 'general' || c.type === 'DIRECT' ? 4 : 0
    await insert(
      db.conversationRead,
      c.members.map((userId) => ({
        conversationId,
        userId,
        lastReadAt: unread ? at(-2) : now,
        lastReadSeq: BigInt(Number(msgSeq) - unread),
        lastDeliveredSeq: msgSeq,
      })),
    )
  }
  await insert(
    db.messageReaction,
    range(8).flatMap((n) => [
      { messageId: id(`msg:general:${n}`), userId: u('lead'), emoji: '👍' },
      ...(n % 2 ? [{ messageId: id(`msg:general:${n}`), userId: u('builder'), emoji: '🎉' }] : []),
    ]),
  )
  await insert(db.userPinnedConversation, [{ userId: me, conversationId: id('conv:general') }])

  // ─── Files ────────────────────────────────────────────
  const COLORS = [
    [99, 102, 241],
    [16, 185, 129],
    [245, 158, 11],
    [239, 68, 68],
    [59, 130, 246],
  ] as const
  const file = async (
    key: string,
    fileName: string,
    mimeType: string,
    body: Buffer,
    extra: Partial<Prisma.AttachmentUncheckedCreateInput>,
  ) => {
    const storageKey = `demo/${key}/${fileName}`
    if (!(await upload(storageKey, body, mimeType))) return false
    await insert(db.attachment, [
      {
        id: id(`file:${key}`),
        fileName,
        fileSize: body.length,
        mimeType,
        storageKey,
        uploadedById: me,
        fileType: mimeType.startsWith('image/') ? 'IMAGE' : 'DOCUMENT',
        ...extra,
      } as Prisma.AttachmentCreateManyInput,
    ])
    return true
  }
  for (const i of range(12)) {
    const [r, g, b] = pick(COLORS, i)
    const image = i % 2 === 0
    await file(
      `task:${i}`,
      image ? `mockup-${i}.png` : `notes-${i}.txt`,
      image ? 'image/png' : 'text/plain',
      image ? png(r, g, b) : Buffer.from(`Demo notes for task ${i}\n`),
      {
        taskId: id(`task:${i}`),
        projectId: projectIds[i % projectIds.length],
        accountId: accountIds[i % projectIds.length],
      },
    )
  }
  await file('chat:general', 'team-photo.png', 'image/png', png(14, 165, 233), {
    messageId: id('msg:general:44'),
  })

  // ─── Docs ─────────────────────────────────────────────
  const body = (title: string) =>
    `<h2>${title}</h2><p>Working notes for the team.</p><ul><li>Goals</li><li>Open questions</li><li>Next steps</li></ul>`
  const DOCS = [
    'Engineering handbook',
    'Release checklist',
    'Brand guidelines',
    'Client onboarding notes',
    'Meeting notes',
    'Architecture overview',
    'Support rota',
    'Empty draft',
  ]
  await insert(
    db.doc,
    range(30).map((i) => {
      const title = i < DOCS.length ? DOCS[i]! : `${pick(DOCS, i)} ${i}`
      const project = i >= 8 ? i % projectIds.length : null
      const content = title === 'Empty draft' ? '' : body(title)
      return {
        id: id(`doc:${i}`),
        title,
        content,
        searchText: content.replace(/<[^>]+>/g, ' '),
        projectId: project === null ? null : projectIds[project],
        accountId: project === null ? null : accountIds[project],
        parentId: null,
        isPinned: i < 2,
        order: i,
        createdById: i % 3 === 0 ? me : u(pick(BUILDERS, i)),
        lastEditedById: me,
        createdAt: at(-60 + i),
      }
    }),
  )
  await insert(db.doc, [
    {
      id: id('doc:child'),
      title: 'Handbook: code review',
      content: body('Code review'),
      parentId: id('doc:0'),
      createdById: me,
      lastEditedById: me,
    },
  ])
  await insert(
    db.docShare,
    range(8).flatMap((i) =>
      STAFF.map((k) => ({
        docId: id(`doc:${i}`),
        userId: u(k),
        permission: k === 'lead' ? ('EDIT' as const) : ('VIEW' as const),
      })),
    ),
  )

  // ─── Credentials and vault ────────────────────────────
  await insert(
    db.vaultEnvironment,
    range(4).map((i) => ({
      id: id(`env:${i}`),
      accountId: accountIds[i]!,
      projectId: projectIds[i]!,
      name: pick(['Production', 'Staging'], i),
      kind: pick(['PROD', 'STAGING'] as const, i),
      createdById: me,
      shareWithAllMembers: true,
    })),
  )
  await insert(
    db.projectCredential,
    range(8).map((i) => ({
      id: id(`cred:${i}`),
      accountId: accountIds[i % 4]!,
      projectId: projectIds[i % 4]!,
      environmentId: id(`env:${i % 4}`),
      label: pick(['Hosting dashboard', 'Database', 'Analytics API key'], i),
      type: pick(['LOGIN', 'DATABASE', 'API_KEY'] as const, i),
      value: { username: 'demo@example.com', password: 'not-a-real-secret' },
      createdById: me,
    })),
  )

  // ─── Calendar and meetings ────────────────────────────
  const eventOffsets = [-20, -12, -7, -3, -1, 0, 0, 1, 2, 3, 5, 7, 10, 14, 21, 28]
  await insert(
    db.calendarEvent,
    eventOffsets.map((offset, i) => ({
      id: id(`event:${i}`),
      title: pick(
        ['Focus block', 'Call the accountant', 'Design review', 'Renew domain', 'Sprint planning'],
        i,
      ),
      startTime: at(offset, 9 + (i % 8)),
      endTime: at(offset, 10 + (i % 8)),
      isAllDay: i % 7 === 3,
      type: i % 2 ? ('REMINDER' as const) : ('TIME_BLOCK' as const),
      createdById: i % 3 ? me : u('lead'),
    })),
  )
  await insert(
    db.calendarEventAssignee,
    eventOffsets.flatMap((_, i) => [
      { calendarEventId: id(`event:${i}`), userId: me },
      { calendarEventId: id(`event:${i}`), userId: u('builder') },
    ]),
  )
  const meetings = range(24).map((i) => {
    const offset = i - 14 === 0 ? 0 : (i - 14) * 2
    const past = offset < 0
    return {
      id: id(`meeting:${i}`),
      title: pick(
        ['Client check-in', 'Sprint review', 'Discovery call', 'Team sync', 'Hiring panel'],
        i,
      ),
      meetingType: pick(
        ['CLIENT_CALL', 'SPRINT_REVIEW', 'LEAD_DISCOVERY', 'INTERNAL', 'HR_MEETING'] as const,
        i,
      ),
      platform: pick(['ZOOM', 'GOOGLE_MEET', 'TEAMS', 'IN_PERSON', 'AGENCYOS'] as const, i),
      meetingLink: 'https://example.com/meet',
      startTime: at(offset, offset === 0 ? 16 : 11),
      endTime: at(offset, offset === 0 ? 17 : 12),
      projectId: projectIds[i % projectIds.length],
      accountId: accountIds[i % projectIds.length],
      agendaText: 'Progress, risks, next steps.',
      notes: past ? 'Agreed to ship the first release next week.' : null,
      keyOutcomes: past ? 'Scope confirmed; follow-up on pricing.' : null,
      transcript: past && i % 3 === 0 ? 'Nadia: Let us start.\nBen: The build is green.' : null,
      transcriptStatus: past && i % 3 === 0 ? ('READY' as const) : ('NONE' as const),
      createdById: me,
    }
  })
  await insert(db.meeting, meetings)
  await insert(
    db.meetingAttendee,
    meetings.flatMap((m, i) =>
      [me, u('lead'), u(pick(BUILDERS, i))].map((userId, n) => ({
        id: id(`attendee:${i}:${n}`),
        meetingId: m.id,
        userId,
        attended: m.startTime < now,
      })),
    ),
  )
  await insert(
    db.meetingActionItem,
    meetings
      .filter((m) => m.startTime < now)
      .map((m, i) => ({
        id: id(`action:${m.id}`),
        meetingId: m.id,
        title: 'Send the follow-up summary',
        assignedToId: i % 2 ? me : u('lead'),
        isCompleted: i % 3 === 0,
      })),
  )

  // ─── Holidays, leave, attendance ──────────────────────
  const weekdayFrom = (offset: number, step: number) => {
    let o = offset
    while (isWeekend(o)) o += step
    return o
  }
  const holidayOffsets = [
    weekdayFrom(-33, -1),
    weekdayFrom(-12, -1),
    weekdayFrom(9, 1),
    weekdayFrom(40, 1),
  ]
  await insert(
    db.holiday,
    holidayOffsets.map((offset, i) => ({
      id: id(`holiday:${i}`),
      name: pick(['Founders day', 'Winter break', 'Public holiday', 'Team offsite'], i),
      date: day(offset),
      createdById: me,
    })),
  )
  // One past change, ending on the default, so the company rules history is not empty.
  await insert(db.policyVersion, [
    {
      id: id('policy:grace'),
      effectiveFrom: day(-90),
      changes: { defaultGraceMinutes: 20 },
      previous: { defaultGraceMinutes: 15 },
      createdById: u('hr'),
    },
  ])
  const tracked = [...STAFF.filter((k) => k !== 'owner').map(u), me]
  const LEAVE_TYPES = ['SICK', 'CASUAL', 'ANNUAL'] as const
  await insert(
    db.leaveAllocation,
    tracked.flatMap((userId) =>
      [now.getFullYear(), now.getFullYear() + 1].flatMap((year) =>
        LEAVE_TYPES.map((type, i) => ({ userId, year, type, totalDays: [10, 10, 20][i]! })),
      ),
    ),
  )
  const leaveStatuses = ['PENDING', 'APPROVED', 'REJECTED', 'APPROVED', 'CANCELLED'] as const
  const leaves = [...BUILDERS, 'bd', 'bdm', 'intern', 'hr'].flatMap((k, i) =>
    range(3).map((n) => {
      const status = pick(leaveStatuses, i + n)
      const offset =
        status === 'PENDING' ? weekdayFrom(4 + i, 1) : weekdayFrom(-6 - n * 15 - (i % 5), -1)
      const half = n === 2 && i % 2 === 0
      const decided = status === 'APPROVED' || status === 'REJECTED'
      return {
        id: id(`leave:${k}:${n}`),
        userId: u(k as Key),
        type: pick(LEAVE_TYPES, i + n),
        kind: half ? ('HALF_DAY' as const) : ('FULL_DAY' as const),
        half: half ? ('FIRST' as const) : null,
        startDate: day(offset),
        endDate: day(offset),
        totalDays: half ? 0.5 : 1,
        reason: pick(['Family event', 'Medical appointment', 'Travel', 'Personal errand'], i + n),
        status,
        approverId: decided ? me : null,
        decidedAt: decided ? at(offset - 2) : null,
        decisionNote: status === 'REJECTED' ? 'Release week, please pick another date.' : null,
      }
    }),
  )
  await insert(db.leaveRequest, leaves)

  const records: Prisma.AttendanceRecordCreateManyInput[] = []
  const segments: Prisma.AttendanceSegmentCreateManyInput[] = []
  const breaks: Prisma.AttendanceBreakCreateManyInput[] = []
  tracked.forEach((userId, n) => {
    const late = TEAM_2.map(u).includes(userId)
    const startHour = late ? 13 : 9
    for (const offset of range(61).map((d) => d - 60)) {
      if (isWeekend(offset) || holidayOffsets.includes(offset)) continue
      // Leave today open for the logins most likely to try clocking in.
      if (offset === 0 && (userId === me || userId === u('builder'))) continue
      const recordId = id(`att:${userId}:${dayKey(offset)}`)
      const leave = leaves.find(
        (l) =>
          l.userId === userId &&
          l.status === 'APPROVED' &&
          l.startDate.getTime() === day(offset).getTime(),
      )
      const variant = (n * 7 + offset + 700) % 17
      const absent = variant === 3 && offset < 0
      const onLeave = leave && leave.kind === 'FULL_DAY'
      const base = {
        id: recordId,
        userId,
        date: day(offset),
        expectedStart: late ? '13:00' : '09:00',
        expectedEnd: late ? '22:00' : '18:00',
        graceMinutesApplied: late ? 10 : 15,
      }
      if (onLeave || absent) {
        records.push({
          ...base,
          status: onLeave ? 'ON_LEAVE' : 'NO_SHOW',
          leaveRequestId: leave?.id ?? null,
          leaveReason: leave?.type ?? null,
        })
        continue
      }
      const lateMinutes = variant === 1 || variant === 9 ? 25 + variant * 3 : 0
      const halfDay = variant === 5 || leave?.kind === 'HALF_DAY'
      const missed = variant === 7 && offset < 0
      const open = offset === 0
      const start = at(offset, startHour, lateMinutes || variant % 10)
      const end = at(offset, startHour + (halfDay ? 4 : 9), variant)
      records.push({
        ...base,
        status: open ? 'OPEN' : missed ? 'MISSED_CHECKOUT' : 'CLOSED',
        checkedInAt: start,
        checkedOutAt: open || missed ? null : end,
        isLate: lateMinutes > 0,
        lateMinutes,
        leaveRequestId: leave?.id ?? null,
      })
      segments.push({
        id: id(`seg:${recordId}`),
        recordId,
        location: variant % 3 === 0 ? 'REMOTE' : 'OFFICE',
        startedAt: start,
        endedAt: open || missed ? null : end,
      })
      if (!halfDay && !open && !missed) {
        breaks.push({
          id: id(`break:${recordId}`),
          recordId,
          startedAt: at(offset, startHour + 4),
          endedAt: at(offset, startHour + 4, 45),
        })
      }
    }
  })
  await insert(db.attendanceRecord, records)
  // A real clock-in can already own a (user, date) slot, so only attach to demo records.
  const kept = new Set(
    (
      await db.attendanceRecord.findMany({
        where: { id: { in: records.map((r) => r.id!) } },
        select: { id: true },
      })
    ).map((r) => r.id),
  )
  await insert(
    db.attendanceSegment,
    segments.filter((s) => kept.has(s.recordId)),
  )
  await insert(
    db.attendanceBreak,
    breaks.filter((b) => kept.has(b.recordId)),
  )

  const hoursDays = range(10)
    .map((d) => -d - 1)
    .filter((o) => !isWeekend(o))
  await insert(
    db.workDayStatus,
    BUILDERS.flatMap((k, n) =>
      hoursDays.map((offset, i) => {
        const missing = (n + i) % 5 === 0 ? 3 : 0
        return {
          id: id(`workday:${k}:${dayKey(offset)}`),
          userId: u(k),
          date: day(offset),
          expectedHours: 8,
          approvedWorkHours: 8 - missing,
          missingHours: missing,
          status: missing ? ('MISSING' as const) : ('COMPLETE' as const),
          reviewStatus: missing ? ('PENDING' as const) : ('NOT_REQUIRED' as const),
          teamLeadId: u(TEAM_2.includes(k) ? 'lead2' : 'lead'),
        }
      }),
    ),
  )

  // ─── Employees ────────────────────────────────────────
  await insert(db.employeeOption, [
    ...['Engineering', 'Design', 'Sales', 'People'].map((name) => ({
      kind: 'DEPARTMENT' as const,
      name,
      normalizedName: name.toLowerCase(),
    })),
    ...[...new Set(PEOPLE.map((p) => p[4]))].map((name) => ({
      kind: 'DESIGNATION' as const,
      name,
      normalizedName: name.toLowerCase(),
    })),
  ])
  await insert(
    db.employeeHrProfile,
    PEOPLE.filter((p) => p[3] !== 'CLIENT').map(([key, , , role], i) => ({
      id: id(`employee:${key}`),
      userId: u(key),
      employeeCode: `DEMO-${String(i + 1).padStart(3, '0')}`,
      joiningDate: day(-900 + i * 55),
      department: role.startsWith('BD')
        ? 'Sales'
        : role === 'HR'
          ? 'People'
          : TEAM_2.includes(key)
            ? 'Design'
            : 'Engineering',
      employmentType: pick(['PERMANENT', 'PERMANENT', 'PROBATION', 'INTERN'] as const, i),
      employmentStatus: key === 'former' ? ('RESIGNED' as const) : ('ACTIVE' as const),
      address: '1 Example Street',
      emergencyContactName: 'Family contact',
      emergencyContactPhone: '+1 555 0199',
      reportsToId: TEAM_1.includes(key)
        ? id('employee:lead')
        : TEAM_2.includes(key)
          ? id('employee:lead2')
          : key === 'owner'
            ? null
            : id('employee:owner'),
      createdById: me,
    })),
  )

  // ─── Assets ───────────────────────────────────────────
  const assetIds = range(30).map((i) => id(`asset:${i}`))
  await insert(
    db.asset,
    assetIds.map((assetId, i) => ({
      id: assetId,
      name: `${pick(['Laptop', 'Monitor', 'Headset', 'Phone', 'Dock'], i)} ${String(i + 1).padStart(2, '0')}`,
      type: pick(['Laptop', 'Monitor', 'Headset', 'Phone', 'Accessory'], i),
      serial: `SN-DEMO-${1000 + i}`,
      purchaseDate: day(-600 + i * 15),
      condition: pick(['NEW', 'GOOD', 'FAIR', 'DAMAGED'] as const, i),
      serviceState:
        i % 11 === 10
          ? ('IN_REPAIR' as const)
          : i % 13 === 12
            ? ('RETIRED' as const)
            : ('NONE' as const),
      createdById: me,
    })),
  )
  await insert(
    db.assetAssignment,
    assetIds.slice(0, 20).map((assetId, i) => ({
      id: id(`assignment:${i}`),
      assetId,
      userId: u(pick(STAFF, i + 1)),
      assignedById: me,
      assignedAt: at(-200 + i * 5),
      returnedAt: i % 6 === 5 ? at(-10) : null,
      returnedById: i % 6 === 5 ? me : null,
      returnCondition: i % 6 === 5 ? ('GOOD' as const) : null,
    })),
  )
  for (const i of range(5)) {
    const [r, g, b] = pick(COLORS, i)
    const storageKey = `demo/assets/${i}.png`
    const image = png(r, g, b)
    if (await upload(storageKey, image, 'image/png')) {
      await insert(db.assetImage, [
        {
          id: id(`assetimage:${i}`),
          assetId: assetIds[i]!,
          fileName: `asset-${i}.png`,
          fileSize: image.length,
          mimeType: 'image/png',
          storageKey,
        },
      ])
    }
  }

  // ─── Hiring ───────────────────────────────────────────
  const POSITIONS = [
    'Frontend Developer',
    'Backend Developer',
    'Product Designer',
    'QA Engineer',
    'Sales Associate',
  ]
  await insert(
    db.position,
    POSITIONS.map((title, i) => ({
      id: id(`position:${i}`),
      title,
      department: i === 4 ? 'Sales' : 'Engineering',
      location: 'Remote',
      description: 'Demo position.',
      status: i === 4 ? ('INACTIVE' as const) : ('ACTIVE' as const),
      createdById: me,
    })),
  )
  await insert(
    db.jobOpening,
    POSITIONS.map((title, i) => ({
      id: id(`opening:${i}`),
      jobCode: `DEMO-JOB-${i + 1}`,
      positionId: id(`position:${i}`),
      quantity: 1 + (i % 2),
      deadline: at(20 - i * 12),
      description: `We are hiring a ${title}.`,
      requirements: 'Two or more years of experience.',
      salaryRange: 'Negotiable',
      status: pick(['ACTIVE', 'ACTIVE', 'ACTIVE', 'INACTIVE', 'CLOSED'] as const, i),
      createdById: u('hr'),
    })),
  )
  const C_STATUS = [
    'NEW_APPLICANTS',
    'SCREENED',
    'CALL_INTERVIEW',
    'TECHNICAL_INTERVIEW',
    'FINAL_INTERVIEW',
    'HIRED',
    'REJECTED',
  ] as const
  await insert(
    db.candidate,
    range(42).map((i) => ({
      id: id(`candidate:${i}`),
      name: `${pick(['Avery', 'Blake', 'Cameron', 'Devon', 'Emery', 'Finley'], i)} ${pick(['Marsh', 'Nolan', 'Ortiz', 'Pratt', 'Quill', 'Rowe', 'Sable'], i)}`,
      email: `candidate${i}@example.com`,
      phone: '+1 555 0111',
      city: pick(['Austin', 'Leeds', 'Berlin', 'Toronto'], i),
      institute: 'Example University',
      educationLevel: 'Bachelor',
      graduationYear: 2015 + (i % 9),
      experienceYears: i % 10,
      expectedSalary: i % 8 === 0 ? 0 : 3000 + (i % 6) * 500,
      noticePeriod: '2 weeks',
      appliedJobOpeningId: id(`opening:${i % POSITIONS.length}`),
      status: pick(C_STATUS, i),
      hrRemarks: i % 3 ? 'Clear communicator.' : null,
      createdById: u('hr'),
      createdAt: at(-(i % 45)),
    })),
  )
  const Q_TYPES = ['CALL_INTERVIEW', 'TECHNICAL_INTERVIEW', 'FINAL_INTERVIEW'] as const
  await insert(
    db.question,
    range(18).map((i) => ({
      id: id(`question:${i}`),
      questionText: `${pick(['Describe a project you are proud of', 'How would you debug a slow page', 'Tell us about a disagreement at work', 'Walk through your testing approach'], i)} (${i + 1})?`,
      idealAnswer: 'Concrete example with trade-offs.',
      category: pick(['TECHNICAL', 'BEHAVIORAL', 'GENERAL', 'PROBLEM_SOLVING'] as const, i),
      interviewType: pick(Q_TYPES, i),
      tags: ['demo'],
      createdById: u('hr'),
    })),
  )
  const interviews = range(24).map((i) => {
    const c = (i % 6) * 7 + pick([2, 3, 4], i)
    const offset = i - 12
    return {
      id: id(`interview:${i}`),
      candidateId: id(`candidate:${c}`),
      interviewerId: i % 3 === 0 ? me : u(pick(['lead', 'lead2', 'hr'] as Key[], i)),
      type: pick(Q_TYPES, i),
      scheduledAt: at(offset, 14),
      meetingLink: 'https://example.com/interview',
      status:
        offset < 0
          ? i % 5 === 0
            ? ('CANCELLED' as const)
            : ('COMPLETED' as const)
          : ('SCHEDULED' as const),
      feedback: offset < 0 ? 'Solid answers.' : null,
      rating: offset < 0 ? 3 + (i % 3) : null,
      createdById: u('hr'),
    }
  })
  await insert(db.interview, interviews)
  await insert(
    db.candidateStageInterviewer,
    interviews.map((i) => ({ candidateId: i.candidateId, userId: i.interviewerId, stage: i.type })),
  )

  // ─── Smaller tabs ─────────────────────────────────────
  await insert(
    db.projectCredential,
    range(3).map((i) => ({
      id: id(`cred:account:${i}`),
      accountId: accountIds[i]!,
      label: 'Domain registrar',
      type: 'LOGIN' as const,
      value: { username: 'demo@example.com', password: 'not-a-real-secret' },
      createdById: me,
    })),
  )
  await insert(
    db.leaveDeduction,
    BUILDERS.slice(0, 3).map((k, i) => ({
      id: id(`deduction:${k}`),
      userId: u(k),
      type: 'CASUAL' as const,
      days: 0.5,
      date: day(-10 - i),
      reason: 'Repeated late arrivals',
      createdById: me,
    })),
  )
  await insert(
    db.benchRequest,
    BUILDERS.slice(0, 5).map((k, i) => ({
      id: id(`bench:${k}`),
      workDayStatusId: id(`workday:${k}:${dayKey(hoursDays[0]!)}`),
      userId: u(k),
      date: day(hoursDays[0]!),
      hours: 2,
      reason: pick(['NO_ASSIGNED_WORK', 'BLOCKED', 'TRAINING'] as const, i),
      note: 'Waiting on the next ticket.',
      status: pick(['PENDING', 'APPROVED', 'REJECTED'] as const, i),
    })),
  )
  // Employee documents live in the database, so they do not need object storage.
  const builderProfile = await db.employeeHrProfile.findUnique({ where: { userId: u('builder') } })
  if (builderProfile) {
    await insert(
      db.employeeDocument,
      (['CNIC_FRONT', 'CNIC_BACK'] as const).map((slot) => ({
        employeeId: builderProfile.id,
        slot,
        name: `${slot.toLowerCase()}.png`,
        mimeType: 'image/png',
        byteSize: png(148, 163, 184).length,
        content: new Uint8Array(png(148, 163, 184)),
      })),
    )
  }
  await insert(db.docTag, [
    { id: id('doctag:howto'), name: 'demo-how-to', color: '#14b8a6', createdById: me },
  ])
  const docTag = await db.docTag.findUniqueOrThrow({ where: { name: 'demo-how-to' } })
  await insert(
    db.docTagAssignment,
    range(6).map((i) => ({ docId: id(`doc:${i}`), tagId: docTag.id })),
  )

  await insert(db.conversation, [
    {
      id: id('conv:schedule'),
      type: 'CHANNEL',
      title: 'Daily standup call',
      platform: 'INTERNAL',
      createdById: me,
    },
  ])
  await insert(db.meetingSchedule, [
    {
      id: id('schedule:standup'),
      title: 'Daily standup call',
      meetingType: 'TEAM_MEETING',
      startDate: dayKey(-14),
      startTimeLocal: '09:30',
      durationMinutes: 15,
      workingDays: [1, 2, 3, 4, 5],
      conversationId: id('conv:schedule'),
      createdById: me,
    },
  ])
  await insert(
    db.conversationMember,
    [me, ...TEAM_1.map(u)].map((userId) => ({
      conversationId: id('conv:schedule'),
      userId,
      addedById: me,
    })),
  )
  await insert(
    db.meetingScheduleParticipant,
    [me, ...TEAM_1.map(u)].map((userId) => ({ scheduleId: id('schedule:standup'), userId })),
  )

  // Soft-deleted rows, so the trash page has something to restore.
  const deletedAt = at(-2)
  await insert(db.account, [
    { id: id('trash:account'), name: 'Retired Demo Account', createdById: me, deletedAt },
  ])
  await insert(
    db.task,
    range(3).map((i) => ({
      id: id(`trash:task:${i}`),
      title: `Discarded task ${i + 1}`,
      assignedToId: me,
      assignedById: me,
      deletedAt,
    })),
  )
  await insert(db.doc, [
    { id: id('trash:doc'), title: 'Old draft', createdById: me, lastEditedById: me, deletedAt },
  ])

  // ─── Portfolio ────────────────────────────────────────
  const P_STATUS = ['DRAFT', 'SCHEDULED', 'PUBLISHED', 'PUBLISHED', 'ARCHIVED'] as const
  const terms = [
    ['TECHNOLOGY', 'React'],
    ['TECHNOLOGY', 'Node.js'],
    ['INDUSTRY', 'Retail'],
    ['SERVICE', 'Product design'],
  ] as const
  await insert(
    db.portfolioTerm,
    terms.map(([kind, name]) => ({
      id: id(`term:${name}`),
      kind,
      name,
      normalizedName: name.toLowerCase(),
    })),
  )
  const termIds = (
    await db.portfolioTerm.findMany({
      where: { normalizedName: { in: terms.map((t) => t[1].toLowerCase()) } },
    })
  ).map((t) => t.id)
  for (const i of range(10)) {
    const status = pick(P_STATUS, i)
    await insert(db.portfolioEntry, [
      {
        id: id(`portfolio:${i}`),
        title: `${pick(WORK, i)} case study ${i + 1}`,
        slug: `demo-case-study-${i + 1}`,
        summary: i === 9 ? '' : 'How we shipped it in six weeks.',
        challenge: 'A slow legacy system.',
        solution: 'A focused rebuild.',
        outcomes: 'Faster pages and fewer support requests.',
        status,
        scheduledAt: status === 'SCHEDULED' ? at(5) : null,
        publishedAt: status === 'PUBLISHED' ? at(-20 - i) : null,
        visibility: pick(['PUBLIC', 'ANONYMOUS', 'PRIVATE'] as const, i),
        featured: i < 3,
        displayOrder: i,
        accountId: accountIds[i],
        projectId: projectIds[i],
        createdById: me,
        updatedById: me,
      },
    ])
    await insert(
      db.portfolioEntryTerm,
      termIds
        .slice(0, 2 + (i % 2))
        .map((termId, position) => ({ portfolioId: id(`portfolio:${i}`), termId, position })),
    )
    await insert(db.portfolioClaim, [
      { portfolioId: id(`portfolio:${i}`), claim: 'Page load time halved', position: 0 },
    ])
    const [r, g, b] = pick(COLORS, i)
    const cover = png(r, g, b)
    if (await file(`portfolio:${i}`, `cover-${i}.png`, 'image/png', cover, { isPublic: true })) {
      await insert(db.portfolioAsset, [
        {
          id: id(`portfolioasset:${i}`),
          portfolioId: id(`portfolio:${i}`),
          attachmentId: id(`file:portfolio:${i}`),
          role: 'COVER_IMAGE',
          checksumSha256: createHash('sha256').update(cover).digest('hex'),
        },
      ])
    }
  }

  // ─── Notifications, activity, computer orders ─────────
  const inbox = [me, u('builder'), u('lead'), u('hr'), u('bd')]
  await insert(
    db.notification,
    inbox.flatMap((userId, n) =>
      range(30).map((i) => {
        const kind = pick(
          [
            ['TASK_ASSIGNED', 'TASK', id(`task:${i}`), 'New task assigned'],
            ['TASK_DUE', 'TASK', id(`task:${i}`), 'Task due soon'],
            ['MEETING_REMINDER', 'MEETING', id(`meeting:${i % 24}`), 'Meeting starting soon'],
            ['PROJECT_UPDATE', 'PROJECT', id(`project:${i % 18}`), 'Project status changed'],
            ['BLOCKER_ASSIGNED', 'BLOCKER', id(`blocker:${i % 14}`), 'Blocker assigned to you'],
            ['LEAVE_REQUESTED', 'LEAVE_REQUEST', id(`leave:builder:${i % 3}`), 'Leave request'],
          ] as const,
          i,
        )
        return {
          id: id(`notification:${n}:${i}`),
          userId,
          type: kind[0],
          entityType: kind[1],
          entityId: kind[2],
          title: kind[3],
          body: 'Open it to see the details.',
          isRead: i > 7,
          projectId: kind[1] === 'PROJECT' ? kind[2] : null,
          createdAt: at(-Math.floor(i / 3), 9, i),
        }
      }),
    ),
  )
  await insert(
    db.activityLog,
    range(60).map((i) => ({
      id: id(`activity:${i}`),
      userId: i % 4 === 0 ? me : u(pick(STAFF, i)),
      action: pick(['CREATED', 'UPDATED', 'COMPLETED', 'ASSIGNED', 'COMMENTED'] as const, i),
      entityType: 'TASK' as const,
      entityId: id(`task:${i}`),
      description: `${pick(['Created', 'Updated', 'Completed', 'Assigned', 'Commented on'], i)} task "${tasks[i]!.title}"`,
      createdAt: at(-Math.floor(i / 6), 10, i % 50),
    })),
  )
  await insert(
    db.computerOrder,
    range(4).map((i) => ({
      id: id(`order:${i}`),
      userId: me,
      instruction: pick(['Summarise this week of commits', 'Draft the release notes'], i),
      status: pick(['DONE', 'FAILED', 'CANCELLED', 'DONE'] as const, i),
      result: i === 2 ? null : 'Demo result.',
      sentByClientId: 'demo',
      completedAt: at(-i - 1),
      expiresAt: at(30),
    })),
  )

  const logins = [
    ...PEOPLE.map((p) => email(p[0])),
    ...(await seedAccessRoles(passwordHash, shiftDay)),
  ]

  log.info({ logins, storage: storageWorks }, 'demo data ready')
}

/** Custom access roles, each with one person who can sign in and try it. */
async function seedAccessRoles(passwordHash: string, shiftId: string): Promise<string[]> {
  const roles = [
    {
      key: 'coordinator',
      name: 'Account Coordinator',
      person: ['Casey', 'Ward'],
      modules: {
        dashboard: 'VIEW',
        accounts: 'MANAGE',
        opportunities: 'VIEW',
        conversations: 'MANAGE',
        attendance: 'MANAGE',
      },
    },
    {
      key: 'people',
      name: 'People Coordinator',
      person: ['Riley', 'Shaw'],
      modules: { employees: 'VIEW', leave: 'MANAGE', attendance: 'MANAGE', docs: 'MANAGE' },
    },
  ] as const

  for (const role of roles) {
    const stored = await db.accessRole.upsert({
      where: { nameKey: role.name.toLowerCase() },
      update: {},
      create: {
        id: id(`access-role:${role.key}`),
        name: role.name,
        nameKey: role.name.toLowerCase(),
        modules: role.modules,
      },
    })
    const address = `demo.${role.key}@example.com`
    await db.user.upsert({
      where: { email: address },
      update: { passwordHash },
      create: {
        id: id(`user:${role.key}`),
        email: address,
        passwordHash,
        firstName: role.person[0],
        lastName: role.person[1],
        role: 'BUILDER',
        accessRoleId: stored.id,
        designation: role.name,
        shiftId,
      },
    })
  }
  return roles.map((role) => `demo.${role.key}@example.com`)
}

main()
  .catch((err) => {
    log.error(err)
    process.exitCode = 1
  })
  .finally(() => db.$disconnect())
