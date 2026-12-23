import { describe, expect, it } from 'vitest'
import { createTaskSchema, updateTaskSchema } from './task'

const bugFields = {
  stepsToReproduce: '<p>Open settings</p>',
  reproduceEvidenceUrl: 'https://example.com/reproduce',
  rootCause: '<p>Stale cache</p>',
  howItIsFixed: '<p>Invalidate cache</p>',
  fixedEvidenceUrl: 'https://example.com/fixed',
}

describe('bug task fields', () => {
  it('retains bug fields when creating a task', () => {
    const result = createTaskSchema.safeParse({
      title: 'Settings regression',
      assignedToId: '11111111-1111-4111-8111-111111111111',
      type: 'BUG',
      ...bugFields,
    })

    expect(result).toMatchObject({
      success: true,
      data: expect.objectContaining(bugFields),
    })
  })

  it('accepts values and nulls when updating bug fields', () => {
    expect(updateTaskSchema.safeParse(bugFields)).toMatchObject({
      success: true,
      data: expect.objectContaining(bugFields),
    })
    expect(
      updateTaskSchema.safeParse({
        stepsToReproduce: null,
        reproduceEvidenceUrl: null,
        rootCause: null,
        howItIsFixed: null,
        fixedEvidenceUrl: null,
      }),
    ).toMatchObject({
      success: true,
      data: {
        stepsToReproduce: null,
        reproduceEvidenceUrl: null,
        rootCause: null,
        howItIsFixed: null,
        fixedEvidenceUrl: null,
      },
    })
  })
})
