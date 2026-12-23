import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import type {
  AgentReviewInput,
  BulkAgentReviewMessage,
  BulkAgentReviewPage,
  ImportJobStatusDTO,
} from '@agencyos/types'
import { toast } from 'sonner'
import { api, extractErrorMessage } from '@/shared/lib/api'

function reviewSignature(review: AgentReviewInput) {
  return JSON.stringify([review.approved, review.detectionStatus ?? 'failed', review.redactions])
}

export function useBulkAgentReview(conversationId: string, userId: string) {
  const client = useQueryClient()
  const endpoint = `/import/conversations/${conversationId}/agent-review`
  const jobKey = `agent-review-job:${userId}:${conversationId}`
  const [jobId, setJobId] = useState<string | null>(() => {
    try {
      return sessionStorage.getItem(jobKey)
    } catch {
      return null
    }
  })
  const [starting, setStarting] = useState(false)
  const [saving, setSaving] = useState(false)
  const [cursors, setCursors] = useState<Array<string | undefined>>([undefined])
  const [edits, setEdits] = useState<
    Record<string, { digest: string; base: string; review: AgentReviewInput }>
  >({})
  const [selection, setSelection] = useState<Record<string, string>>({})
  const status = useQuery({
    queryKey: ['bulk-agent-review-job', userId, conversationId, jobId],
    queryFn: async () =>
      (await api.get(`${endpoint}/jobs/${jobId}`)).data.data as ImportJobStatusDTO,
    enabled: !!jobId,
    refetchInterval: (query) =>
      ['PENDING', 'PROCESSING'].includes(query.state.data?.status ?? '') ? 3000 : false,
    retry: false,
  })
  const running =
    !!jobId &&
    (!status.data || ['PENDING', 'PROCESSING'].includes(status.data.status)) &&
    !status.isError
  const page = useQuery({
    queryKey: ['bulk-agent-review', userId, conversationId, cursors.at(-1), status.data?.status],
    queryFn: async () =>
      (
        await api.get(endpoint, {
          params: { cursor: cursors.at(-1) },
        })
      ).data.data as BulkAgentReviewPage,
    refetchInterval: running ? 5000 : false,
    staleTime: 0,
  })
  const messages = page.data?.messages ?? []
  const pending = messages.filter((message) => !reviewFor(message).approved)
  const selected = pending.filter((message) => selection[message.id] === message.contentDigest)

  function hasDraft(message: BulkAgentReviewMessage) {
    return (
      edits[message.id]?.digest === message.contentDigest &&
      edits[message.id]?.base === reviewSignature(message.review)
    )
  }

  function reviewFor(message: BulkAgentReviewMessage) {
    return hasDraft(message) ? edits[message.id].review : message.review
  }

  function edit(message: BulkAgentReviewMessage, review: AgentReviewInput) {
    setEdits((previous) => ({
      ...previous,
      [message.id]: {
        digest: message.contentDigest,
        base: reviewSignature(message.review),
        review,
      },
    }))
  }

  async function start() {
    setStarting(true)
    try {
      const job = (await api.post(endpoint)).data.data as { jobId: string }
      setJobId(job.jobId)
      try {
        sessionStorage.setItem(jobKey, job.jobId)
      } catch {
        // sessionStorage can be unavailable (private mode)
      }
      toast.success('AI scan queued. Messages stay blocked until you approve their previews.')
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not start AI scan'))
    } finally {
      setStarting(false)
    }
  }

  async function save(
    reviews: Array<{ message: BulkAgentReviewMessage; review: AgentReviewInput }>,
  ) {
    if (saving || !reviews.length) return
    setSaving(true)
    const succeeded = new Set<string>()
    let failures = 0
    try {
      for (let offset = 0; offset < reviews.length; offset += 5) {
        const batch = reviews.slice(offset, offset + 5)
        const results = await Promise.allSettled(
          batch.map(async ({ message, review }) => {
            const mutationKey = ['import-agent-review-write', message.id]
            if (client.isMutating({ mutationKey })) throw new Error('Message review is saving')
            await client
              .getMutationCache()
              .build(client, {
                mutationKey,
                mutationFn: async () => {
                  const endpoint = `/import/messages/${message.id}/agent-review`
                  const latest = (await api.get(endpoint)).data.data as {
                    content: string
                    contentDigest: string
                    review: AgentReviewInput
                  }
                  if (
                    latest.contentDigest !== message.contentDigest ||
                    latest.content !== message.content ||
                    reviewSignature(latest.review) !== reviewSignature(message.review)
                  ) {
                    throw new Error('Message review changed. Reload and review it again.')
                  }
                  await api.patch(endpoint, { ...review, contentDigest: message.contentDigest })
                },
              })
              .execute(undefined)
            client.setQueryData(['import-agent-review', message.id], {
              content: message.content,
              contentDigest: message.contentDigest,
              review,
            })
            succeeded.add(message.id)
          }),
        )
        failures += results.filter((result) => result.status === 'rejected').length
      }
      if (succeeded.size)
        toast.success(
          `${succeeded.size} message${succeeded.size === 1 ? '' : 's'} ${reviews.every(({ review }) => review.approved) ? 'approved' : 'saved'}`,
        )
      if (failures)
        toast.error(
          `${failures} message${failures === 1 ? '' : 's'} could not be saved. Reload and review ${failures === 1 ? 'it' : 'them'} again.`,
        )
      setEdits((previous) =>
        Object.fromEntries(Object.entries(previous).filter(([id]) => !succeeded.has(id))),
      )
      setSelection((previous) =>
        Object.fromEntries(Object.entries(previous).filter(([id]) => !succeeded.has(id))),
      )
      await client.invalidateQueries({ queryKey: ['bulk-agent-review', userId, conversationId] })
    } finally {
      setSaving(false)
    }
  }

  function nextPage() {
    if (!page.data?.nextCursor) return
    setCursors([...cursors, page.data.nextCursor])
    setSelection({})
    setEdits({})
  }
  function previousPage() {
    setCursors(cursors.slice(0, -1))
    setSelection({})
    setEdits({})
  }
  return {
    page,
    status,
    messages,
    pending,
    selected,
    reviewFor,
    edit,
    start,
    running,
    starting,
    saving,
    nextPage,
    previousPage,
    hasPreviousPage: cursors.length > 1,
    pageNumber: cursors.length,
    dirty: messages.some(hasDraft),
    saveOne: (message: BulkAgentReviewMessage, review: AgentReviewInput) =>
      save([{ message, review }]),
    saveEdits: () =>
      save(messages.filter(hasDraft).map((message) => ({ message, review: reviewFor(message) }))),
    approveSelected: () =>
      save(
        selected.map((message) => ({ message, review: { ...reviewFor(message), approved: true } })),
      ),
    toggle: (message: BulkAgentReviewMessage) =>
      setSelection((previous) => {
        const next = { ...previous }
        if (next[message.id] === message.contentDigest) delete next[message.id]
        else next[message.id] = message.contentDigest
        return next
      }),
    toggleAll: () =>
      setSelection(
        selected.length === pending.length
          ? {}
          : Object.fromEntries(pending.map((message) => [message.id, message.contentDigest])),
      ),
  }
}
