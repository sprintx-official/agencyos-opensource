import type { CandidateDTO } from '../../../types'
import { RemarksStatusForm } from './remarks-status-form'

interface Props {
  candidate: CandidateDTO
  isManager: boolean
}

export function CandidateRemarksTab({ candidate, isManager }: Props) {
  return <RemarksStatusForm candidate={candidate} isManager={isManager} variant="inline" />
}
