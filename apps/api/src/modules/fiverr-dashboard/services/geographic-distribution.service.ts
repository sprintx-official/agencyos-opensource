import {
  computeGeographicDistribution,
  type GeographicDistribution,
} from '../../../shared/lib/geographic-distribution'
import { fiverrCohortWhere, type ResolvedFilters } from '../fiverr-dashboard.helpers'

export type { GeographicDistribution } from '../../../shared/lib/geographic-distribution'

export async function getGeographicDistribution(
  filters: ResolvedFilters,
): Promise<GeographicDistribution> {
  return computeGeographicDistribution(fiverrCohortWhere(filters))
}
