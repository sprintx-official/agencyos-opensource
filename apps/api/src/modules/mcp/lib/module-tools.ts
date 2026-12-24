import type { ModuleKey } from '@agencyos/types'
import { mayUse } from '../../../shared/access/access-state'

interface ToolModules {
  modules: readonly ModuleKey[]
  write?: boolean
}

const PROJECT_LOOKUP: ToolModules = { modules: ['projects', 'tasks', 'docs', 'conversations'] }

/** What a custom role needs for each MCP tool. A tool not listed here is hidden from it. */
const TOOL_MODULES: Record<string, ToolModules> = {
  get_my_projects: PROJECT_LOOKUP,
  get_project_members: PROJECT_LOOKUP,
  get_messages: { modules: ['conversations'] },
  search_messages: { modules: ['conversations'] },
  get_tasks: { modules: ['tasks'] },
  get_docs: { modules: ['docs'] },
  get_doc: { modules: ['docs'] },
  search_docs: { modules: ['docs'] },
  create_doc: { modules: ['docs'], write: true },
  update_doc: { modules: ['docs'], write: true },
  append_to_doc: { modules: ['docs'], write: true },
}

/** Tools that reach the person's own computer rather than any module. */
const OWN_TOOLS = new Set([
  'send_to_my_computer',
  'get_my_computer_orders',
  'cancel_computer_order',
])

export function toolAllowedByModules(name: string, userId: string): boolean {
  if (OWN_TOOLS.has(name)) return true
  const need = TOOL_MODULES[name]
  return need ? mayUse(userId, need.modules, need.write) : mayUse(userId, [])
}
