import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFile } from 'node:fs/promises'
import { collectProductionPackages, auditProduction } from './audit-production.mjs'

const lockfile = {
  lockfileVersion: '9.0',
  importers: {
    '.': { devDependencies: { lint: { version: '1.0.0' } } },
    'apps/web': {
      dependencies: {
        app: { version: '1.0.0(peer@2.0.0)' },
        shared: { version: 'link:../../packages/shared' },
      },
      optionalDependencies: { optional: { version: '1.0.0' } },
    },
    'packages/shared': { dependencies: { alias: { version: 'real@2.0.0' } } },
  },
  snapshots: {
    'app@1.0.0(peer@2.0.0)': { dependencies: { leaf: '1.0.0' } },
    'leaf@1.0.0': { dependencies: { app: '1.0.0(peer@2.0.0)' } },
    'real@2.0.0': {},
    'optional@1.0.0': {},
    'lint@1.0.0': {},
    'unused@1.0.0': {},
  },
}

test('audits production and optional transitive packages once across cycles, peers, and workspace links', () => {
  assert.deepEqual(collectProductionPackages(lockfile), {
    app: ['1.0.0'],
    leaf: ['1.0.0'],
    real: ['2.0.0'],
    optional: ['1.0.0'],
  })
})

test('rejects missing dependency snapshots and unsupported lockfile versions', () => {
  assert.throws(() => collectProductionPackages({ ...lockfile, snapshots: {} }), /Missing snapshot/)
  assert.throws(
    () => collectProductionPackages({ ...lockfile, lockfileVersion: '10.0' }),
    /lockfile version/,
  )
})

test('rejects links that do not resolve to a workspace importer', () => {
  assert.throws(
    () =>
      collectProductionPackages({
        ...lockfile,
        importers: { '.': { dependencies: { local: { version: 'link:../unknown' } } } },
      }),
    /workspace link/,
  )
})

test('handles a large shared graph without expanding every dependency path', () => {
  const snapshots = Object.fromEntries(
    Array.from({ length: 2500 }, (_, index) => [
      `dependency-${index}@1.0.0`,
      {
        dependencies: {
          [`dependency-${(index + 1) % 2500}`]: '1.0.0',
          [`dependency-${(index + 2) % 2500}`]: '1.0.0',
        },
      },
    ]),
  )
  const packages = collectProductionPackages({
    lockfileVersion: '9.0',
    importers: { '.': { dependencies: { 'dependency-0': { version: '1.0.0' } } } },
    snapshots,
  })
  assert.equal(Object.keys(packages).length, 2500)
})

const finding = {
  id: 123,
  url: 'https://github.com/advisories/GHSA-1111-2222-3333',
  title: 'Example vulnerability',
  severity: 'high',
  vulnerable_versions: '<2.0.0',
}
const response = (report) => async (_url, options) => {
  assert.equal(options.method, 'POST')
  assert.deepEqual(JSON.parse(options.body), collectProductionPackages(lockfile))
  return { ok: true, json: async () => report }
}

test('blocks applicable high and critical findings while matching the locked versions', async () => {
  const result = await auditProduction(lockfile, {}, response({ leaf: [finding] }))
  assert.equal(result.exitCode, 1)
  assert.deepEqual(result.findings[0].versions, ['1.0.0'])
  assert.equal(
    (
      await auditProduction(
        lockfile,
        {},
        response({ leaf: [{ ...finding, severity: 'critical' }] }),
      )
    ).exitCode,
    1,
  )
  assert.equal(
    (
      await auditProduction(
        lockfile,
        {},
        response({ leaf: [{ ...finding, vulnerable_versions: '>=2' }] }),
      )
    ).exitCode,
    0,
  )
})

test('honors only the existing GHSA exclusions and the high severity threshold', async () => {
  const exclusions = { ignoreGhsas: ['GHSA-1111-2222-3333'] }
  assert.equal(
    (await auditProduction(lockfile, exclusions, response({ leaf: [finding] }))).exitCode,
    0,
  )
  assert.equal(
    (
      await auditProduction(
        lockfile,
        {},
        response({ leaf: [{ ...finding, severity: 'moderate' }] }),
      )
    ).exitCode,
    0,
  )
})

test('fails closed on registry errors, malformed reports, and unknown severity', async () => {
  await assert.rejects(
    auditProduction(lockfile, { ignoreCves: ['CVE-2026-12345'] }, response({})),
    /GHSA IDs/,
  )
  await assert.rejects(
    auditProduction(lockfile, {}, async () => {
      throw new Error('Network unavailable')
    }),
    /Network unavailable/,
  )
  await assert.rejects(
    auditProduction(lockfile, {}, async () => ({ ok: false, status: 410 })),
    /HTTP 410/,
  )
  await assert.rejects(
    auditProduction(lockfile, {}, response({ leaf: 'invalid' })),
    /Invalid audit response/,
  )
  await assert.rejects(
    auditProduction(lockfile, {}, response({ leaf: [{ ...finding, severity: 'unknown' }] })),
    /Invalid advisory/,
  )
  await assert.rejects(
    auditProduction(
      lockfile,
      {},
      response({ leaf: [{ ...finding, vulnerable_versions: 'invalid' }] }),
    ),
    /Invalid advisory/,
  )
})
