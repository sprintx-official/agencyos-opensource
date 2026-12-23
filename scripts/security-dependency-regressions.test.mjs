import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { once } from 'node:events'
import { runInNewContext } from 'node:vm'
import { test } from 'node:test'

const require = createRequire(import.meta.url)
const { http } = require('follow-redirects')

async function listen(handler) {
  const server = createServer(handler)
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  return { server, url: `http://127.0.0.1:${server.address().port}` }
}

async function request(url, options) {
  return new Promise((resolve, reject) => {
    const req = http.get(url, options, (response) => {
      let body = ''
      response.on('data', (chunk) => {
        body += chunk
      })
      response.on('end', () => resolve(JSON.parse(body)))
    })
    req.on('error', reject)
  })
}

test('strips cross-realm custom sensitive headers across origins and preserves ordinary headers', async () => {
  const target = await listen((req, res) => res.end(JSON.stringify(req.headers)))
  const source = await listen((req, res) => {
    if (req.url === '/same') res.end(JSON.stringify(req.headers))
    else {
      res.writeHead(302, { Location: target.url })
      res.end()
    }
  })
  const options = {
    sensitiveHeaders: runInNewContext("['X-Agency-Secret']"),
    headers: { 'X-Agency-Secret': 'private-test-value', 'X-Public': 'ordinary' },
  }
  try {
    const direct = await request(`${source.url}/same`, options)
    assert.equal(direct['x-agency-secret'], 'private-test-value')
    const redirected = await request(source.url, options)
    assert.equal(redirected['x-agency-secret'], undefined)
    assert.equal(redirected['x-public'], 'ordinary')
  } finally {
    await Promise.all([
      new Promise((resolve) => source.server.close(resolve)),
      new Promise((resolve) => target.server.close(resolve)),
    ])
  }
})
