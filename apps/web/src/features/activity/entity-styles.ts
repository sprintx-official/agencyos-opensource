export const entityStyles: Record<
  string,
  { bg: string; text: string; dot: string; label: string }
> = {
  CLIENT: { bg: 'bg-green-50', text: 'text-green-600', dot: 'bg-green-400', label: 'Account' },
  PROJECT: { bg: 'bg-blue-50', text: 'text-blue-600', dot: 'bg-blue-400', label: 'Project' },
  TASK: { bg: 'bg-amber-50', text: 'text-amber-600', dot: 'bg-amber-400', label: 'Task' },
  BLOCKER: { bg: 'bg-red-50', text: 'text-red-600', dot: 'bg-red-400', label: 'Blocker' },
  MESSAGE: { bg: 'bg-purple-50', text: 'text-purple-600', dot: 'bg-purple-400', label: 'Message' },
  FILE: { bg: 'bg-orange-50', text: 'text-orange-600', dot: 'bg-orange-400', label: 'File' },
  MEETING: { bg: 'bg-purple-50', text: 'text-purple-600', dot: 'bg-purple-400', label: 'Meeting' },
  DELIVERABLE: {
    bg: 'bg-emerald-50',
    text: 'text-emerald-600',
    dot: 'bg-emerald-400',
    label: 'Deliverable',
  },
  NOTE: { bg: 'bg-gray-100', text: 'text-gray-600', dot: 'bg-gray-400', label: 'Note' },
  USER: { bg: 'bg-gray-100', text: 'text-gray-600', dot: 'bg-gray-400', label: 'User' },
  CONVERSATION: {
    bg: 'bg-blue-50',
    text: 'text-blue-600',
    dot: 'bg-blue-400',
    label: 'Conversation',
  },
  IMPORT_BATCH: {
    bg: 'bg-violet-50',
    text: 'text-violet-600',
    dot: 'bg-violet-400',
    label: 'Import',
  },
}
