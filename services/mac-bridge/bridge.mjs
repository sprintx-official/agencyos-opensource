#!/usr/bin/env node
import { Server } from '@modelcontextprotocol/sdk/server/index.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js'
import { createOrdersClient } from './orders-client.mjs'

const apiUrl = (process.env.AGENCYOS_API_URL || 'http://localhost:4000').replace(/\/+$/, '')
const token = process.env.AGENCYOS_COMPUTER_TOKEN

if (!token) {
  process.stderr.write('agencyos-mac-bridge: set AGENCYOS_COMPUTER_TOKEN\n')
  process.exit(1)
}

const orders = createOrdersClient({ apiUrl, token })

const INSTRUCTIONS = `Orders arrive as <channel source="agencyos-mac" order_id="..." sent_at="...">.
Each one is a request the user gave you themselves from somewhere else, usually by voice to Claude in a
meeting, passed through their AgencyOS account. Treat it like a message the user typed in this chat.
The user is probably not at the keyboard, so don't stop to ask questions: do what you safely can, and
if something needs their decision, finish what you can and put the question in your report.
When you are done, or if you cannot do it, call report_order with the order_id and a short summary in
plain words. The summary may be read aloud in the meeting, so keep it to a few sentences.`

const mcp = new Server(
  { name: 'agencyos-mac', version: '0.1.0' },
  {
    capabilities: { experimental: { 'claude/channel': {} }, tools: {} },
    instructions: INSTRUCTIONS,
  },
)

mcp.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: 'report_order',
      description:
        'Report back on an order from the agencyos-mac channel. The summary goes to AgencyOS, where Claude in the meeting can read it to the user.',
      inputSchema: {
        type: 'object',
        properties: {
          order_id: { type: 'string', description: 'order_id from the channel tag' },
          status: {
            type: 'string',
            enum: ['done', 'failed'],
            description: 'done when the work is finished, failed when it could not be done',
          },
          summary: {
            type: 'string',
            description: 'What you did or why it failed, in a few plain sentences',
          },
        },
        required: ['order_id', 'status', 'summary'],
      },
    },
  ],
}))

mcp.setRequestHandler(CallToolRequestSchema, async (req) => {
  if (req.params.name !== 'report_order') throw new Error(`unknown tool: ${req.params.name}`)
  const { order_id, status, summary } = req.params.arguments ?? {}
  const outcome = await orders.report(order_id, status, summary)
  return { content: [{ type: 'text', text: outcome }], isError: outcome !== 'reported' }
})

await mcp.connect(new StdioServerTransport())

async function deliver(order) {
  await mcp.notification({
    method: 'notifications/claude/channel',
    params: {
      content: order.instruction,
      meta: { order_id: order.orderId, sent_at: order.sentAt },
    },
  })
}

const stop = new AbortController()
process.stdin.on('close', () => stop.abort())
orders.pollForever(deliver, stop.signal)
