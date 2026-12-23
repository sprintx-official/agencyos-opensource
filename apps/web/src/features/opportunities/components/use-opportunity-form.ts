import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { api } from '@/shared/lib/api'
import { EMPTY_CLIENT, type ClientInfoState } from './opportunity-form-client-info'
import type { OpportunityType } from '../types'

interface NamedOption {
  id: string
  name: string
}

interface UseOpportunityFormParams {
  onCreated: () => void
  defaultAccountId?: string
  defaultType?: OpportunityType
}

export function useOpportunityForm({
  onCreated,
  defaultAccountId,
  defaultType = 'JOB',
}: UseOpportunityFormParams) {
  const queryClient = useQueryClient()

  const [type, setType] = useState<OpportunityType>(defaultType)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [platform, setPlatform] = useState<string>('UPWORK')
  const [budget, setBudget] = useState('')
  const [budgetType, setBudgetType] = useState('FIXED')
  const [duration, setDuration] = useState('')
  const [deliveryDays, setDeliveryDays] = useState('')
  const [category, setCategory] = useState('')
  const [subcategory, setSubcategory] = useState('')
  const [techStack, setTechStack] = useState('')
  const [sourceUrl, setSourceUrl] = useState('')
  const [postedAt, setPostedAt] = useState('')
  const [references, setReferences] = useState('')
  const [additionalInfo, setAdditionalInfo] = useState('')
  const [accountContactId, setAccountContactId] = useState('')
  const [accountId, setAccountId] = useState(defaultAccountId ?? '')
  const [salesChannelId, setSalesChannelId] = useState('')

  const [experienceLevel, setExperienceLevel] = useState('')
  const [projectType, setProjectType] = useState('')
  const [connectsRequired, setConnectsRequired] = useState('')
  const [workload, setWorkload] = useState('')

  const [frequency, setFrequency] = useState('')
  const [languageRequirements, setLanguageRequirements] = useState('')
  const [designTopic, setDesignTopic] = useState('')

  const [clientInfo, setClientInfo] = useState<ClientInfoState>(EMPTY_CLIENT)

  const isJob = type === 'JOB'

  const contactsQuery = useQuery({
    queryKey: ['account-contacts', accountId],
    queryFn: async () => {
      if (!accountId) return []
      const res = await api.get(`/accounts/${accountId}`)
      return (res.data.data?.contacts ?? []) as NamedOption[]
    },
    enabled: !!accountId,
  })

  const contacts = contactsQuery.data ?? []

  const clientsQuery = useQuery({
    queryKey: ['accounts', 'options'],
    queryFn: async () => {
      const res = await api.get<{ data: NamedOption[] }>('/accounts/options')
      return res.data.data
    },
    staleTime: 5 * 60 * 1000,
  })

  const clients = clientsQuery.data ?? []

  const clientOptions = useMemo(
    () => clients.map((c) => ({ value: c.id, label: c.name })),
    [clients],
  )
  const contactOptions = useMemo(
    () => contacts.map((c) => ({ value: c.id, label: c.name })),
    [contacts],
  )

  const createMutation = useMutation({
    mutationFn: (data: Record<string, unknown>) => api.post('/opportunities', data),
    onSuccess: (_res, variables) => {
      toast.success('Opportunity created')
      queryClient.invalidateQueries({ queryKey: ['opportunities-pipeline'] })
      queryClient.invalidateQueries({ queryKey: ['opportunities-inbox'] })
      queryClient.invalidateQueries({ queryKey: ['opportunities-inbox-count'] })
      queryClient.invalidateQueries({ queryKey: ['opportunities-list'] })
      queryClient.invalidateQueries({ queryKey: ['fiverr-dashboard'] })
      const createdAccountId = (variables as { accountId?: string }).accountId
      if (createdAccountId) {
        queryClient.invalidateQueries({
          queryKey: ['accounts', createdAccountId, 'opportunities'],
        })
      }
      onCreated()
    },
    onError: () => toast.error('Failed to create opportunity'),
  })

  function buildMetadata(): Record<string, unknown> | undefined {
    const m: Record<string, unknown> = {}
    if (isJob && platform === 'UPWORK') {
      if (experienceLevel) m.experienceLevel = experienceLevel
      if (projectType) m.projectType = projectType
      if (connectsRequired) m.connectsRequired = parseInt(connectsRequired, 10)
      if (workload) m.workload = workload
    }
    if (isJob && platform === 'FIVERR') {
      if (frequency) m.frequency = frequency
      if (languageRequirements) m.languageRequirements = languageRequirements
      if (designTopic) m.designTopic = designTopic
    }
    const c = clientInfo
    if (c.clientCountry) m.clientCountry = c.clientCountry
    if (c.clientRating) m.clientRating = parseFloat(c.clientRating)
    if (c.clientReviewsCount) m.clientReviewsCount = parseInt(c.clientReviewsCount, 10)
    if (c.clientJobsPosted) m.clientJobsPosted = parseInt(c.clientJobsPosted, 10)
    if (c.clientHireRate) m.clientHireRate = c.clientHireRate
    if (c.clientTotalSpent) m.clientTotalSpent = c.clientTotalSpent
    if (c.clientPastHires) m.clientPastHires = parseInt(c.clientPastHires, 10)
    if (c.clientPaymentVerified) m.clientPaymentVerified = true
    if (c.clientMemberSince) m.clientMemberSince = c.clientMemberSince
    if (c.clientType) m.clientType = c.clientType
    if (c.clientIndustry) m.clientIndustry = c.clientIndustry
    return Object.keys(m).length > 0 ? m : undefined
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!title.trim() || !description.trim()) {
      toast.error('Title and description are required')
      return
    }
    if (isJob && !platform) {
      toast.error('Platform is required for jobs')
      return
    }
    const parsedRefs = references
      .split('\n')
      .map((r) => r.trim())
      .filter(Boolean)
    const parsedStack = techStack
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)

    createMutation.mutate({
      type,
      title: title.trim(),
      description: description.trim(),
      platform: platform || undefined,
      budget: budget ? parseFloat(budget) : undefined,
      budgetType: budget ? budgetType : undefined,
      duration: duration || undefined,
      deliveryDays: deliveryDays ? parseInt(deliveryDays, 10) : undefined,
      category: category || undefined,
      subcategory: subcategory || undefined,
      techStack: parsedStack.length ? parsedStack : undefined,
      sourceUrl: sourceUrl || undefined,
      postedAt: postedAt ? new Date(postedAt).toISOString() : undefined,
      references: parsedRefs.length ? parsedRefs : undefined,
      additionalInfo: additionalInfo || undefined,
      accountContactId: accountContactId || undefined,
      accountId: accountId || undefined,
      salesChannelId: salesChannelId || undefined,
      metadata: buildMetadata(),
    })
  }

  return {
    type,
    setType,
    title,
    setTitle,
    description,
    setDescription,
    platform,
    setPlatform,
    budget,
    setBudget,
    budgetType,
    setBudgetType,
    duration,
    setDuration,
    deliveryDays,
    setDeliveryDays,
    category,
    setCategory,
    subcategory,
    setSubcategory,
    techStack,
    setTechStack,
    sourceUrl,
    setSourceUrl,
    postedAt,
    setPostedAt,
    references,
    setReferences,
    additionalInfo,
    setAdditionalInfo,
    accountContactId,
    setAccountContactId,
    accountId,
    setAccountId,
    salesChannelId,
    setSalesChannelId,
    experienceLevel,
    setExperienceLevel,
    projectType,
    setProjectType,
    connectsRequired,
    setConnectsRequired,
    workload,
    setWorkload,
    frequency,
    setFrequency,
    languageRequirements,
    setLanguageRequirements,
    designTopic,
    setDesignTopic,
    clientInfo,
    setClientInfo,
    isJob,
    contactsQuery,
    clientsQuery,
    clientOptions,
    contactOptions,
    createMutation,
    handleSubmit,
  }
}
