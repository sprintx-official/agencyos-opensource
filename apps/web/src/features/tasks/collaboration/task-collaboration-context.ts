import { createContext, useContext } from 'react'

import type { TaskCollaborationState } from './task-collaboration-types'

const disabledState: TaskCollaborationState = {
  document: null,
  provider: null,
  status: 'disabled',
  collaborators: [],
  setActiveField: () => undefined,
}

export const TaskCollaborationContext = createContext<TaskCollaborationState>(disabledState)

export function useTaskCollaboration(): TaskCollaborationState {
  return useContext(TaskCollaborationContext)
}
