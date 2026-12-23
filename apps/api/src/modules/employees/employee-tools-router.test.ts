import { randomUUID } from 'node:crypto'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import express, { type NextFunction, type Request, type Response } from 'express'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'

const fixture = vi.hoisted(() => ({ actorId: '' }))
vi.mock('../../shared/middleware/auth', () => ({
  authenticate: (req: Request & { user?: unknown }, res: Response, next: NextFunction) => {
    const role = req.get('x-test-role')
    if (!role) {
      res.sendStatus(401)
      return
    }
    req.user = { userId: fixture.actorId, role }
    next()
  },
}))

import { prisma } from '../../shared/lib/prisma'
import { errorHandler } from '../../shared/middleware/error-handler'
import { employeesRouter } from './employees.router'

let server: http.Server
let base: string
const userId = randomUUID()
const employeeId = randomUUID()
const optionName = `Test department ${randomUUID()}`
const photo = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLttAAAAABJRU5ErkJggg==',
  'base64',
)

beforeAll(async () => {
  fixture.actorId = randomUUID()
  await prisma.user.createMany({
    data: [
      { id: fixture.actorId, role: 'HR' as const, firstName: 'Test', lastName: 'HR' },
      { id: userId, role: 'BUILDER' as const, firstName: 'Test', lastName: 'Employee' },
    ].map((user) => ({ ...user, email: `${user.id}@test.local`, passwordHash: 'x' })),
  })
  await prisma.employeeHrProfile.create({
    data: { id: employeeId, userId, employeeCode: employeeId, createdById: fixture.actorId },
  })

  const app = express()
  app.use(express.json())
  app.use('/employees', employeesRouter)
  app.use(errorHandler)
  server = http.createServer(app)
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/employees`
})

afterAll(async () => {
  if (server) await new Promise<void>((resolve) => server.close(() => resolve()))
  await prisma.employeeOption.deleteMany({ where: { normalizedName: optionName.toLowerCase() } })
  await prisma.employeeHrProfile.deleteMany({ where: { id: employeeId } })
  await prisma.user.deleteMany({ where: { id: { in: [userId, fixture.actorId] } } })
  await prisma.$disconnect()
})

const as = (role: string) => ({ 'x-test-role': role })

async function responseData<T>(response: globalThis.Response): Promise<T> {
  return ((await response.json()) as { data: T }).data
}

function upload(kind: string, name: string, content: Uint8Array<ArrayBuffer>) {
  const body = new FormData()
  body.set('kind', kind)
  body.set('file', new Blob([content]), name)
  return fetch(`${base}/${employeeId}/documents`, { method: 'POST', body, headers: as('HR') })
}

it('keeps each CNIC side in one slot and restricts document content to HR and Owners', async () => {
  const first = await upload('CNIC_FRONT', 'front.png', new Uint8Array(photo))
  expect(first.status).toBe(201)
  const front = await responseData<{ id: string }>(first)
  expect(front).toMatchObject({ kind: 'CNIC_FRONT', name: 'front.png' })
  expect(front).not.toHaveProperty('content')
  const replacement = await upload('CNIC_FRONT', 'updated.png', new Uint8Array(photo))
  expect(replacement.status).toBe(201)
  expect((await responseData<{ id: string }>(replacement)).id).toBe(front.id)
  const back = await upload('CNIC_BACK', 'back.png', new Uint8Array(photo))
  expect(back.status).toBe(201)

  const attachment = await upload(
    'ATTACHMENT',
    'contract.pdf',
    new TextEncoder().encode('%PDF-1.7\n'),
  )
  expect(attachment.status).toBe(201)
  const list = await fetch(`${base}/${employeeId}/documents`, { headers: as('OWNER') })
  expect((await responseData<{ name: string }[]>(list)).map((row) => row.name).sort()).toEqual([
    'back.png',
    'contract.pdf',
    'updated.png',
  ])
  expect(
    (await upload('CNIC_BACK', 'wrong.pdf', new TextEncoder().encode('%PDF-1.7\n'))).status,
  ).toBe(400)

  const path = `${base}/${employeeId}/documents/${front.id}/content`
  expect((await fetch(path)).status).toBe(401)
  expect((await fetch(path, { headers: as('BUILDER') })).status).toBe(403)
  expect(
    (await fetch(`${base}/${randomUUID()}/documents/${front.id}/content`, { headers: as('OWNER') }))
      .status,
  ).toBe(404)
  const response = await fetch(path, { headers: as('HR') })
  expect(response.status).toBe(200)
  expect(response.headers.get('content-disposition')).toContain('attachment')
  expect(response.headers.get('cache-control')).toContain('no-store')
  expect(Buffer.from(await response.arrayBuffer())).toEqual(photo)
})

it('lists active settings choices and archives them without editing employee records', async () => {
  const path = `${base}/settings/options`
  const option = { kind: 'DEPARTMENT', name: optionName }
  const save = (active: boolean) =>
    fetch(path, {
      method: 'PUT',
      headers: { ...as('HR'), 'content-type': 'application/json' },
      body: JSON.stringify({ ...option, active }),
    })
  const list = async () => responseData<unknown[]>(await fetch(path, { headers: as('OWNER') }))
  expect((await save(true)).status).toBe(200)
  expect(await list()).toContainEqual(option)
  expect((await save(false)).status).toBe(200)
  expect(await list()).not.toContainEqual(option)
  expect((await fetch(path, { headers: as('BD') })).status).toBe(403)
})
