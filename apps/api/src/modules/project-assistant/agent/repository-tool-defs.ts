import { z } from 'zod'
import type { PreparedRepositoryContext } from '../../github/github-context.service'
import {
  compareRepositoryFiles,
  listRepositoryFiles,
  readRepositoryFile,
  RepositorySourceToolError,
  searchRepositorySource,
} from '../../github/repository-source-tools'
import type { AgentToolRequest, AgentToolResponse } from './agent-tool-response'

const selectorShape = {
  repository: z.string().min(1).max(200),
  commitSha: z.string().regex(/^[0-9a-f]{40}$/i),
}

const listSchema = z
  .object({
    ...selectorShape,
    path: z.string().max(1_000).optional(),
  })
  .strict()

const searchSchema = z
  .object({
    ...selectorShape,
    query: z.string().min(1).max(256),
    path: z.string().max(1_000).optional(),
    caseSensitive: z.boolean().optional(),
  })
  .strict()

const readSchema = z
  .object({
    ...selectorShape,
    path: z.string().min(1).max(1_000),
    startLine: z.number().int().positive().optional(),
    endLine: z.number().int().positive().optional(),
  })
  .strict()

const compareSchema = z
  .object({
    repository: z.string().min(1).max(200),
    baseCommitSha: z.string().regex(/^[0-9a-f]{40}$/i),
    headCommitSha: z.string().regex(/^[0-9a-f]{40}$/i),
    path: z.string().min(1).max(1_000),
  })
  .strict()

export function buildRepositoryDynamicTools(
  repositories: PreparedRepositoryContext[],
  availableOnDemand = false,
) {
  if (repositories.length === 0 && !availableOnDemand) return []
  return [
    {
      type: 'namespace',
      name: 'repository',
      description:
        'Read bounded evidence from immutable repository snapshots prepared for this turn.',
      tools: [
        tool(
          'list_files',
          'List files beneath a path in one prepared repository at an exact commit.',
          ['repository', 'commitSha'],
          { path: stringProperty('Optional relative directory path.') },
        ),
        tool(
          'search_source',
          'Search text in one prepared repository and return exact file and line coordinates.',
          ['repository', 'commitSha', 'query'],
          {
            query: stringProperty('Literal text to find.', 256),
            path: stringProperty('Optional relative file or directory path.'),
            caseSensitive: { type: 'boolean' },
          },
        ),
        tool(
          'read_file',
          'Read a bounded line range from one text file at an exact commit.',
          ['repository', 'commitSha', 'path'],
          {
            path: stringProperty('Relative text-file path.'),
            startLine: integerProperty('First one-based line.'),
            endLine: integerProperty('Last one-based line.'),
          },
        ),
        {
          type: 'function',
          name: 'compare_file',
          description: 'Compare one text file between two prepared immutable commits.',
          inputSchema: {
            type: 'object',
            additionalProperties: false,
            required: ['repository', 'baseCommitSha', 'headCommitSha', 'path'],
            properties: {
              repository: stringProperty('Repository handle, full name, or mapped id.', 200),
              baseCommitSha: shaProperty(),
              headCommitSha: shaProperty(),
              path: stringProperty('Relative text-file path.'),
            },
          },
        },
      ],
    },
  ]
}

export function createRepositoryToolHandler(
  repositories: PreparedRepositoryContext[],
  signal?: AbortSignal,
) {
  return async (request: AgentToolRequest): Promise<AgentToolResponse> => {
    try {
      if (signal?.aborted) throw new RepositorySourceToolError('CANCELLED')
      if (request.namespace !== 'repository') return failure('UNKNOWN_NAMESPACE')
      const options = { signal }
      let result: unknown
      if (request.tool === 'list_files') {
        result = await listRepositoryFiles(
          repositories,
          listSchema.parse(request.arguments),
          options,
        )
      } else if (request.tool === 'search_source') {
        result = await searchRepositorySource(
          repositories,
          searchSchema.parse(request.arguments),
          options,
        )
      } else if (request.tool === 'read_file') {
        result = await readRepositoryFile(
          repositories,
          readSchema.parse(request.arguments),
          options,
        )
      } else if (request.tool === 'compare_file') {
        result = await compareRepositoryFiles(
          repositories,
          compareSchema.parse(request.arguments),
          options,
        )
      } else {
        return failure('UNKNOWN_TOOL')
      }
      return {
        success: true,
        contentItems: [{ type: 'inputText', text: JSON.stringify(result) }],
      }
    } catch (error) {
      if (error instanceof RepositorySourceToolError) return failure(error.code)
      if (error instanceof z.ZodError) return failure('INVALID_INPUT')
      return failure('SOURCE_UNAVAILABLE')
    }
  }
}

function tool(
  name: string,
  description: string,
  required: string[],
  extraProperties: Record<string, unknown>,
) {
  return {
    type: 'function',
    name,
    description,
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      required,
      properties: {
        repository: stringProperty('Repository handle, full name, or mapped id.', 200),
        commitSha: shaProperty(),
        ...extraProperties,
      },
    },
  }
}

function stringProperty(description: string, maxLength = 1_000) {
  return { type: 'string', minLength: 1, maxLength, description }
}

function shaProperty() {
  return {
    type: 'string',
    pattern: '^[0-9a-fA-F]{40}$',
    description: 'Exact prepared commit SHA.',
  }
}

function integerProperty(description: string) {
  return { type: 'integer', minimum: 1, description }
}

function failure(code: string): AgentToolResponse {
  return {
    success: false,
    contentItems: [{ type: 'inputText', text: `Repository tool failed: ${code}` }],
  }
}
