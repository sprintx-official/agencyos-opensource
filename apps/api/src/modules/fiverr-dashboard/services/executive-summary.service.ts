import { prisma } from '../../../shared/lib/prisma'
import {
  cohortOpportunityWhere,
  convertedWhere,
  fiverrCohortWhere,
  inProgressWhere,
  lostWhere,
  type ResolvedFilters,
} from '../fiverr-dashboard.helpers'
import { pctChange, pointChange, ratePercent, type Kpi } from '../fiverr-dashboard.kpi'

interface PeriodAggregate {
  totalLeads: number
  converted: number
  inProgress: number
  lost: number
  pipelineValue: number
  opportunityCount: number
}

async function aggregatePeriod(
  filters: ResolvedFilters,
  range: 'current' | 'previous',
): Promise<PeriodAggregate> {
  const [totalLeads, converted, inProgress, lost, opportunityAgg] = await Promise.all([
    prisma.account.count({ where: fiverrCohortWhere(filters, range) }),
    prisma.account.count({ where: convertedWhere(filters, range) }),
    prisma.account.count({ where: inProgressWhere(filters, range) }),
    prisma.account.count({ where: lostWhere(filters, range) }),
    prisma.opportunity.aggregate({
      where: cohortOpportunityWhere(filters, range),
      _sum: { budget: true },
      _count: { budget: true },
    }),
  ])

  return {
    totalLeads,
    converted,
    inProgress,
    lost,
    pipelineValue: Number(opportunityAgg._sum.budget ?? 0),
    opportunityCount: opportunityAgg._count.budget ?? 0,
  }
}

export async function getExecutiveSummary(filters: ResolvedFilters): Promise<Kpi[]> {
  const [current, previous] = await Promise.all([
    aggregatePeriod(filters, 'current'),
    aggregatePeriod(filters, 'previous'),
  ])

  const conversion = ratePercent(current.converted, current.totalLeads)
  const prevConversion = ratePercent(previous.converted, previous.totalLeads)
  const avgDealSize =
    current.opportunityCount > 0 ? Math.round(current.pipelineValue / current.opportunityCount) : 0
  const prevAvgDealSize =
    previous.opportunityCount > 0
      ? Math.round(previous.pipelineValue / previous.opportunityCount)
      : 0
  const leadsPerDay = filters.rangeDays > 0 ? current.totalLeads / filters.rangeDays : 0

  return [
    {
      key: 'totalLeads',
      label: 'Total Leads',
      value: current.totalLeads,
      format: 'count',
      subtitle: `${leadsPerDay.toFixed(1)}/day`,
      delta: pctChange(current.totalLeads, previous.totalLeads),
    },
    {
      key: 'conversion',
      label: 'Conversion Rate',
      value: conversion,
      format: 'percent',
      subtitle: `${current.converted} of ${current.totalLeads} clients won`,
      delta: pointChange(conversion, prevConversion),
    },
    {
      key: 'inProgress',
      label: 'In Progress',
      value: current.inProgress,
      format: 'count',
      subtitle: `${ratePercent(current.inProgress, current.totalLeads).toFixed(1)}% of leads`,
      tone: 'positive',
      delta: pctChange(current.inProgress, previous.inProgress),
    },
    {
      key: 'lost',
      label: 'Lost Deals',
      value: current.lost,
      format: 'count',
      subtitle: `${ratePercent(current.lost, current.totalLeads).toFixed(1)}% of leads`,
      tone: 'negative',
      delta: pctChange(current.lost, previous.lost),
    },
    {
      key: 'pipelineValue',
      label: 'Pipeline Value',
      value: current.pipelineValue,
      format: 'currency',
      subtitle: `${current.opportunityCount} opportunit${current.opportunityCount === 1 ? 'y' : 'ies'}`,
      delta: pctChange(current.pipelineValue, previous.pipelineValue),
    },
    {
      key: 'avgDealSize',
      label: 'Avg Deal Size',
      value: avgDealSize,
      format: 'currency',
      subtitle: `across ${current.opportunityCount} opportunit${current.opportunityCount === 1 ? 'y' : 'ies'}`,
      delta: pctChange(avgDealSize, prevAvgDealSize),
    },
  ]
}
