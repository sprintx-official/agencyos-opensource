import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createRequire } from 'node:module'
import { createServer, get } from 'node:http'
import { once } from 'node:events'
import zlib from 'node:zlib'

const require = createRequire(import.meta.url)
const proxyaddr = require('proxy-addr')
const { SourceMapConsumer } = require('source-map-js')

test('mapped IPv6 trust ranges cannot match arbitrary IPv4 clients', () => {
  for (const range of ['::ffff:10.0.0.0/8', '::/1']) {
    const trust = proxyaddr.compile(range)
    assert.equal(trust('203.0.113.10'), false)
    assert.equal(
      proxyaddr(
        { socket: { remoteAddress: '203.0.113.10' }, headers: { 'x-forwarded-for': '10.1.2.3' } },
        trust,
      ),
      '203.0.113.10',
    )
  }
  for (const range of ['10.0.0.0/8', '::ffff:10.0.0.0/104']) {
    const trust = proxyaddr.compile(range)
    assert.equal(trust('10.1.2.3'), true)
    assert.equal(trust('203.0.113.10'), false)
  }
})

const basicMap = { version: 3, sources: ['input.js'], names: [], mappings: 'AAAA' }
const indexedMap = (line, map = basicMap) => ({
  version: 3,
  sections: [{ offset: { line, column: 0 }, map }],
})

test('indexed source maps reject excessive, invalid and accumulated section offsets', () => {
  for (const line of [Number.MAX_SAFE_INTEGER, Infinity, -1, 0.5, '1']) {
    assert.throws(() => new SourceMapConsumer(indexedMap(line)), /offset/i)
  }
  assert.throws(() => new SourceMapConsumer(indexedMap(6000000, indexedMap(6000000))), /offset/i)
  const consumer = new SourceMapConsumer(indexedMap(2))
  assert.deepEqual(consumer.originalPositionFor({ line: 3, column: 1 }), {
    source: 'input.js',
    line: 1,
    column: 0,
    name: null,
  })
})
