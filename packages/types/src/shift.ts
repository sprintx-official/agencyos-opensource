export interface ShiftDTO {
  id: string
  name: string
  startTime: string
  endTime: string
  graceMinutes: number | null
  workingDays: number[]
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export interface ShiftWithCountDTO extends ShiftDTO {
  assignedUserCount: number
}

export interface ShiftSummaryDTO {
  id: string
  name: string
  startTime: string
  endTime: string
}
