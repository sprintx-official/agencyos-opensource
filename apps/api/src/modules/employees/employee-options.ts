import { Router } from 'express'
import { z } from 'zod'
import { prisma } from '../../shared/lib/prisma'
import { validate } from '../../shared/middleware/validate'

const optionSchema = z.object({
  kind: z.enum(['DEPARTMENT', 'DESIGNATION']),
  name: z.string().trim().min(1).max(100),
  active: z.boolean(),
})

export const employeeOptionsRouter = Router()

employeeOptionsRouter.get('/settings/options', async (_req, res) => {
  const options = await prisma.employeeOption.findMany({
    where: { active: true },
    orderBy: { name: 'asc' },
    select: { kind: true, name: true },
  })
  res.json({ data: options })
})

employeeOptionsRouter.put('/settings/options', validate(optionSchema), async (req, res) => {
  const { kind, name, active } = req.body as z.infer<typeof optionSchema>
  const key = { kind, normalizedName: name.toLowerCase() }
  const data = await prisma.employeeOption.upsert({
    where: { kind_normalizedName: key },
    create: { ...key, name, active },
    update: active ? { name, active } : { active },
    select: { kind: true, name: true, active: true },
  })
  res.json({ data })
})
