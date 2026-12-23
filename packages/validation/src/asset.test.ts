import { describe, expect, it } from 'vitest'
import { assetImageIdParamSchema, createAssetSchema, updateAssetSchema } from './asset'

describe('asset schemas', () => {
  it('accepts a custom asset type after trimming it', () => {
    const result = createAssetSchema.safeParse({
      name: 'Office chair',
      type: ' Furniture ',
    })

    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.type).toBe('Furniture')
    }
  })

  it('rejects a blank asset type', () => {
    const result = createAssetSchema.safeParse({
      name: 'Office chair',
      type: ' ',
    })

    expect(result.success).toBe(false)
  })

  it('accepts new asset types and specifications on create', () => {
    const parsed = createAssetSchema.parse({
      name: 'Reception dispenser',
      type: 'WATER_DISPENSER',
      specifications: 'Bottom-load, 220V',
    })
    expect(parsed.type).toBe('WATER_DISPENSER')
    expect(parsed.specifications).toBe('Bottom-load, 220V')
  })

  it('accepts clearing specifications on update', () => {
    const parsed = updateAssetSchema.parse({
      type: 'FURNITURE',
      specifications: null,
    })
    expect(parsed.type).toBe('FURNITURE')
    expect(parsed.specifications).toBeNull()
  })

  it('validates image delete params with both ids present', () => {
    const parsed = assetImageIdParamSchema.parse({
      id: '550e8400-e29b-41d4-a716-446655440000',
      imageId: '550e8400-e29b-41d4-a716-446655440001',
    })
    expect(parsed.imageId).toBe('550e8400-e29b-41d4-a716-446655440001')
  })
})
