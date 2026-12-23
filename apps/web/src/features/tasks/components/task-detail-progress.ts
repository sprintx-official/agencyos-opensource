import type { TaskInfo } from '../types'

function hasContent(value: string | null | undefined) {
  return Boolean(value?.replace(/<[^>]*>/g, '').trim())
}

export function getBugRepairStates(task: TaskInfo) {
  return [
    true,
    hasContent(task.stepsToReproduce) || Boolean(task.reproduceEvidenceUrl),
    hasContent(task.rootCause),
    hasContent(task.howItIsFixed) || Boolean(task.fixedEvidenceUrl),
    task.status === 'DONE',
  ]
}

export function getBugRepairProgress(task: TaskInfo) {
  const states = getBugRepairStates(task)
  const completed = states.filter(Boolean).length
  const firstIncomplete = states.findIndex((state) => !state)
  return { completed, current: firstIncomplete === -1 ? states.length - 1 : firstIncomplete }
}
