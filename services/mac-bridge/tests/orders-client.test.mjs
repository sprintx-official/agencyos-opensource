import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createOrdersClient } from '../orders-client.mjs'

function jsonResponse(status, body) {
  return { ok: status >= 200 && status < 300, status, json: async () => body }
}

test('delivers picked-up orders and keeps polling', async () => {
  const replies = [
    jsonResponse(200, { data: { orderId: 'o1', instruction: 'run tests', sentAt: 'now' } }),
    jsonResponse(200, { data: null }),
  ]
  const stop = new AbortController()
  const calls = []
  const client = createOrdersClient({
    apiUrl: 'https://api.test',
    token: 't',
    fetchImpl: async (url, init) => {
      calls.push({ url, auth: init.headers.authorization })
      const reply = replies.shift()
      if (!reply) stop.abort()
      return reply ?? jsonResponse(200, { data: null })
    },
  })
  const delivered = []
  await client.pollForever(async (order) => delivered.push(order.orderId), stop.signal)
  assert.deepEqual(delivered, ['o1'])
  assert.equal(calls[0].url, 'https://api.test/api/v1/computer-orders/next?waitSeconds=25')
  assert.equal(calls[0].auth, 'Bearer t')
})

test('stops for good when the token is rejected', async () => {
  let count = 0
  const client = createOrdersClient({
    apiUrl: 'https://api.test',
    token: 't',
    fetchImpl: async () => {
      count++
      return jsonResponse(401, {})
    },
  })
  await client.pollForever(async () => {}, new AbortController().signal)
  assert.equal(count, 1)
})

test('backs off and retries after a network error', async () => {
  const stop = new AbortController()
  const waits = []
  let count = 0
  const client = createOrdersClient({
    apiUrl: 'https://api.test',
    token: 't',
    fetchImpl: async () => {
      count++
      if (count >= 3) stop.abort()
      throw new Error('offline')
    },
    sleep: async (ms) => waits.push(ms),
  })
  await client.pollForever(async () => {}, stop.signal)
  assert.deepEqual(waits, [1000, 2000])
})

test('reports results and explains refusals', async () => {
  const sent = []
  const statuses = [200, 409]
  const client = createOrdersClient({
    apiUrl: 'https://api.test',
    token: 't',
    fetchImpl: async (url, init) => {
      sent.push({ url, body: JSON.parse(init.body) })
      return jsonResponse(statuses.shift(), {})
    },
  })
  assert.equal(await client.report('o1', 'done', '  Tests pass. '), 'reported')
  assert.deepEqual(sent[0], {
    url: 'https://api.test/api/v1/computer-orders/o1/result',
    body: { status: 'done', result: 'Tests pass.' },
  })
  assert.equal(
    await client.report('o1', 'done', 'again'),
    'order was already finished or cancelled',
  )
  assert.match(await client.report('o1', 'maybe', 'x'), /required/)
})
