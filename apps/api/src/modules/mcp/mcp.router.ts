import { Router, type Response } from 'express'
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js'
import { logger } from '../../shared/lib/logger'
import { requireMcpAuth, type McpAuthRequest } from './mcp.auth'
import { buildServer } from './mcp.server'
import { hasMcpAccess } from './lib/project-workspace-access'

export const mcpRouter = Router()

mcpRouter.post('/', requireMcpAuth, async (req: McpAuthRequest, res: Response) => {
  if (!req.mcp) {
    res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'No PAT context' } })
    return
  }
  if (!hasMcpAccess(req.mcp.user.role)) {
    res.status(403).json({
      error: { code: 'FORBIDDEN', message: 'AgencyOS MCP is not available for your role' },
    })
    return
  }
  const start = Date.now()
  const transport = new StreamableHTTPServerTransport({
    // Stateless mode: every request gets its own session.
    sessionIdGenerator: undefined,
  })

  res.on('close', () => {
    void transport.close()
  })

  try {
    const server = buildServer({
      patId: req.mcp.pat.id,
      userId: req.mcp.user.id,
      role: req.mcp.user.role,
      scopes: req.mcp.pat.scopes,
      bearerKind: req.mcp.bearerKind,
    })
    await server.connect(transport)
    await transport.handleRequest(req, res, req.body)
  } catch (err) {
    logger.error({ err, patId: req.mcp.pat.id }, 'mcp request failed')
    if (!res.headersSent) {
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'MCP transport error' } })
    }
  } finally {
    logger.info(
      { patId: req.mcp.pat.id, userId: req.mcp.user.id, durationMs: Date.now() - start },
      'mcp request complete',
    )
  }
})

// MCP clients sometimes probe with GET / DELETE; reject cleanly.
mcpRouter.get('/', (_req, res) => {
  res.status(405).json({
    error: { code: 'METHOD_NOT_ALLOWED', message: 'Use POST /api/v1/mcp' },
  })
})
mcpRouter.delete('/', (_req, res) => res.status(405).end())
