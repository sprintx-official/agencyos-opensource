import { describe, it, expect } from 'vitest'
import { assertAvailableForAssign, computeStatus, AssetsError } from '../assets.service'

describe('computeStatus', () => {
  it('returns AVAILABLE when no assignment and serviceState NONE', () => {
    expect(computeStatus('NONE', false)).toBe('AVAILABLE')
  })

  it('returns ASSIGNED when an active assignment exists and serviceState NONE', () => {
    expect(computeStatus('NONE', true)).toBe('ASSIGNED')
  })

  it('returns IN_REPAIR even while an assignment is active (assignee retained)', () => {
    expect(computeStatus('IN_REPAIR', true)).toBe('IN_REPAIR')
    expect(computeStatus('IN_REPAIR', false)).toBe('IN_REPAIR')
  })

  it('returns RETIRED regardless of assignment', () => {
    expect(computeStatus('RETIRED', false)).toBe('RETIRED')
    expect(computeStatus('RETIRED', true)).toBe('RETIRED')
  })
})

describe('assertAvailableForAssign', () => {
  it('passes for an AVAILABLE asset', () => {
    expect(() => assertAvailableForAssign('NONE', false)).not.toThrow()
  })

  it('rejects when already assigned', () => {
    expect(() => assertAvailableForAssign('NONE', true)).toThrow(AssetsError)
  })

  it('rejects when in repair', () => {
    expect(() => assertAvailableForAssign('IN_REPAIR', false)).toThrow(AssetsError)
  })

  it('rejects when retired', () => {
    expect(() => assertAvailableForAssign('RETIRED', false)).toThrow(AssetsError)
  })
})
