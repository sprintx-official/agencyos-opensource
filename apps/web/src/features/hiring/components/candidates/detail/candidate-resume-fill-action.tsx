import { useCallback, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { extractErrorMessage } from '@/shared/lib/api'
import {
  useCandidateResumeFillJob,
  useResumeExtraction,
  useStartCandidateResumeFill,
  useStartResumeExtraction,
} from '../../../api'
import type { CandidateDTO, CandidateResumeFillDTO } from '../../../types'

interface Props {
  candidate: CandidateDTO
  isManager: boolean
  onFillReady: (fill: CandidateResumeFillDTO) => void
}

export function CandidateResumeFillAction({ candidate, isManager, onFillReady }: Props) {
  const extraction = useResumeExtraction(
    isManager && candidate.resumeUrl ? candidate.id : undefined,
  )
  const startExtraction = useStartResumeExtraction()
  const startFill = useStartCandidateResumeFill()
  const [fillJobId, setFillJobId] = useState<string | null>(null)
  const fillJob = useCandidateResumeFillJob(candidate.id, fillJobId ?? undefined)
  const [waiting, setWaiting] = useState(false)
  const shownFailure = useRef<string | null>(null)
  const appliedFillJob = useRef<string | null>(null)
  const shownFillFailure = useRef<string | null>(null)
  const status = extraction.data?.status ?? candidate.resumeExtraction.status
  const errorMessage = extraction.data?.errorMessage ?? candidate.resumeExtraction.errorMessage

  const prepareForm = useCallback(async () => {
    try {
      const job = await startFill.mutateAsync({
        candidateId: candidate.id,
        requestId: crypto.randomUUID(),
      })
      setFillJobId(job.jobId)
      setWaiting(false)
    } catch (err) {
      setWaiting(false)
      toast.error(extractErrorMessage(err, 'Failed to prepare candidate form'))
    }
  }, [candidate.id, startFill])

  useEffect(() => {
    if (waiting && status === 'EXTRACTED' && !startFill.isPending && !fillJobId) {
      void prepareForm()
    }
  }, [status, waiting, startFill.isPending, fillJobId, prepareForm])

  useEffect(() => {
    if (status !== 'FAILED' || !errorMessage || shownFailure.current === errorMessage) return
    shownFailure.current = errorMessage
    setWaiting(false)
    toast.error(errorMessage)
  }, [status, errorMessage])

  useEffect(() => {
    const result = fillJob.data
    if (!fillJobId || result?.jobId !== fillJobId) return
    if (result.status === 'COMPLETED' && result.fill && appliedFillJob.current !== fillJobId) {
      appliedFillJob.current = fillJobId
      onFillReady(result.fill)
      setFillJobId(null)
    } else if (result.status === 'FAILED' && shownFillFailure.current !== fillJobId) {
      shownFillFailure.current = fillJobId
      toast.error(result.errorMessage ?? 'Failed to prepare candidate form')
      setFillJobId(null)
    }
  }, [fillJob.data, fillJobId, onFillReady])

  useEffect(() => {
    if (!fillJobId || !fillJob.error || shownFillFailure.current === fillJobId) return
    shownFillFailure.current = fillJobId
    toast.error(extractErrorMessage(fillJob.error, 'Failed to prepare candidate form'))
    setFillJobId(null)
  }, [fillJob.error, fillJobId])

  if (!isManager || !candidate.resumeUrl) return null

  async function handleClick() {
    if (status === 'EXTRACTED') {
      await prepareForm()
      return
    }
    setWaiting(true)
    try {
      await startExtraction.mutateAsync(candidate.id)
    } catch (err) {
      setWaiting(false)
      toast.error(extractErrorMessage(err, 'Failed to start CV extraction'))
    }
  }

  const extracting = status === 'PENDING' || status === 'PROCESSING' || startExtraction.isPending
  const preparing = startFill.isPending || fillJobId !== null
  const label = preparing
    ? 'Preparing form…'
    : extracting
      ? 'Extracting CV…'
      : status === 'FAILED'
        ? 'Retry CV extraction'
        : 'Fill data from CV'

  return (
    <button
      type="button"
      onClick={() => void handleClick()}
      disabled={extracting || preparing}
      className="inline-flex items-center gap-1.5 border border-accent/40 text-accent hover:bg-accent/5 rounded-lg h-9 px-3 text-sm font-medium disabled:opacity-60 disabled:cursor-wait cursor-pointer"
    >
      {label}
    </button>
  )
}
