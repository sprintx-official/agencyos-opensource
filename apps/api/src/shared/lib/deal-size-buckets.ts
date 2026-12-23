const DEAL_SIZE_BUCKETS: ReadonlyArray<{
  key: string
  label: string
  min: number
  max: number
}> = [
  { key: 'lt500', label: '< $500', min: 0, max: 500 },
  { key: '500to2k', label: '$500 – $2K', min: 500, max: 2000 },
  { key: '2kto5k', label: '$2K – $5K', min: 2000, max: 5000 },
  { key: '5kto10k', label: '$5K – $10K', min: 5000, max: 10_000 },
  { key: 'gt10k', label: '> $10K', min: 10_000, max: Number.POSITIVE_INFINITY },
]

export interface DealSizeBucketCount {
  key: string
  label: string
  count: number
}

export function bucketDealSizes(values: number[]): DealSizeBucketCount[] {
  const buckets = DEAL_SIZE_BUCKETS.map((b) => ({ key: b.key, label: b.label, count: 0 }))

  for (const value of values) {
    if (!isFinite(value)) continue
    const idx = DEAL_SIZE_BUCKETS.findIndex((b) => value >= b.min && value < b.max)
    if (idx >= 0) buckets[idx].count++
  }

  return buckets
}
