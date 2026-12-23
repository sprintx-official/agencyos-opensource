import { Router, Response } from 'express'
import { AuthRequest } from '../../shared/middleware/auth'
import { validate } from '../../shared/middleware/validate'
import { createAccountContactSchema, updateAccountContactSchema } from '@agencyos/validation'
import { logger } from '../../shared/lib/logger'
import { logActivity } from '../../shared/lib/activity'
import * as accountsService from './accounts.service'
import { requireAccount } from './accounts.router-helpers'

export const contactsRouter = Router({ mergeParams: true })

contactsRouter.get('/', async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id as string
    if (!(await requireAccount(req, res, id))) return
    const contacts = await accountsService.listContacts(id)
    res.json({ data: contacts })
  } catch (err) {
    logger.error(err)
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to fetch contacts' } })
  }
})

contactsRouter.post(
  '/',
  validate(createAccountContactSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const accountId = req.params.id as string
      if (!(await requireAccount(req, res, accountId))) return
      const contact = await accountsService.createContact(accountId, req.body)
      res.status(201).json({ data: contact })
    } catch (err) {
      logger.error(err)
      res
        .status(500)
        .json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to create contact' } })
    }
  },
)

contactsRouter.put(
  '/:contactId',
  validate(updateAccountContactSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const accountId = req.params.id as string
      const contactId = req.params.contactId as string
      if (!(await requireAccount(req, res, accountId))) return
      const existing = await accountsService.findContact(contactId, accountId)
      if (!existing) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Contact not found' } })
        return
      }
      const contact = await accountsService.updateContact(accountId, contactId, req.body)
      res.json({ data: contact })
    } catch (err) {
      logger.error(err)
      res
        .status(500)
        .json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to update contact' } })
    }
  },
)

contactsRouter.delete('/:contactId', async (req: AuthRequest, res: Response) => {
  try {
    const accountId = req.params.id as string
    const contactId = req.params.contactId as string
    if (!(await requireAccount(req, res, accountId))) return
    const existing = await accountsService.findContact(contactId, accountId)
    if (!existing) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Contact not found' } })
      return
    }
    await accountsService.deleteContact(contactId)
    logActivity({
      userId: req.user!.userId,
      action: 'DELETED',
      entityType: 'CLIENT',
      entityId: accountId,
      description: `Deleted contact "${existing.name}"`,
    })
    res.json({ message: 'Contact deleted' })
  } catch (err) {
    logger.error(err)
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to delete contact' } })
  }
})
