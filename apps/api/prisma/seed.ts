import path from 'node:path'
import dotenv from 'dotenv'
dotenv.config({ path: path.resolve(__dirname, '../../../.env') })
dotenv.config({ path: path.resolve(__dirname, '../../../.env.dev') })

import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import bcrypt from 'bcrypt'
import pino from 'pino'

const log = pino()

async function main() {
  const { DATABASE_URL, SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD } = process.env
  if (!DATABASE_URL) throw new Error('DATABASE_URL is required')
  if (!SEED_ADMIN_EMAIL || !SEED_ADMIN_PASSWORD) {
    throw new Error('Set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD to create the first admin')
  }
  if (SEED_ADMIN_PASSWORD.length < 12) {
    throw new Error('SEED_ADMIN_PASSWORD must be at least 12 characters')
  }

  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: DATABASE_URL }) })
  try {
    const email = SEED_ADMIN_EMAIL.trim().toLowerCase()
    await prisma.user.upsert({
      where: { email },
      update: {},
      create: {
        email,
        passwordHash: await bcrypt.hash(SEED_ADMIN_PASSWORD, 12),
        firstName: 'Admin',
        lastName: 'User',
        role: 'OWNER',
        status: 'ACTIVE',
      },
    })
    log.info({ email }, 'admin user ready')
  } finally {
    await prisma.$disconnect()
  }
}

main().catch((err) => {
  log.error(err)
  process.exit(1)
})
