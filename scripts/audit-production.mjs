import { readFile } from 'node:fs/promises'
import { posix, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import YAML from 'yaml'
import semver from 'semver'

const severityLevels = { info: 0, low: 1, moderate: 2, high: 3, critical: 4 }

export function collectProductionPackages(lockfile) {
  if (String(lockfile.lockfileVersion) !== '9.0' || !lockfile.importers || !lockfile.snapshots) {
    throw new Error('Unsupported or incomplete pnpm lockfile version; expected 9.0')
  }
  const queue = []
  const visited = new Set()
  const packages = new Map()

  function enqueue(dependencies = {}, importer) {
    for (const [name, dependency] of Object.entries(dependencies)) {
      const reference = typeof dependency === 'string' ? dependency : dependency.version
      if (typeof reference !== 'string') throw new Error(`Invalid dependency reference: ${name}`)
      if (reference.startsWith('link:')) {
        const target = importer && posix.normalize(posix.join(importer, reference.slice(5)))
        if (!target || !lockfile.importers[target])
          throw new Error(`Invalid workspace link: ${name}`)
        continue
      }
      const key = `${name}@${reference}`
      const alias = reference.replace(/^npm:/, '')
      if (Object.hasOwn(lockfile.snapshots, key)) queue.push(key)
      else if (Object.hasOwn(lockfile.snapshots, alias)) queue.push(alias)
      else throw new Error(`Missing snapshot: ${key}`)
    }
  }

  for (const [importer, project] of Object.entries(lockfile.importers)) {
    enqueue(project.dependencies, importer)
    enqueue(project.optionalDependencies, importer)
  }
  for (let index = 0; index < queue.length; index++) {
    const key = queue[index]
    if (visited.has(key)) continue
    visited.add(key)
    const plain = key.split('(')[0]
    const separator = plain.lastIndexOf('@')
    const name = plain.slice(0, separator)
    const version = plain.slice(separator + 1)
    if (!name || !semver.valid(version)) throw new Error(`Unsupported package snapshot: ${key}`)
    if (!packages.has(name)) packages.set(name, new Set())
    packages.get(name).add(version)
    enqueue(lockfile.snapshots[key].dependencies)
    enqueue(lockfile.snapshots[key].optionalDependencies)
  }
  return Object.fromEntries([...packages].map(([name, versions]) => [name, [...versions].sort()]))
}

export async function auditProduction(lockfile, config = {}, request = fetch) {
  if (config.ignoreCves?.length) throw new Error('Convert audit CVE exclusions to GHSA IDs')
  const packages = collectProductionPackages(lockfile)
  const response = await request('https://registry.npmjs.org/-/npm/v1/security/advisories/bulk', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(packages),
    signal: AbortSignal.timeout(30_000),
  })
  if (!response.ok) throw new Error(`Registry audit failed: HTTP ${response.status}`)
  const report = await response.json()
  if (!report || typeof report !== 'object' || Array.isArray(report)) {
    throw new Error('Invalid audit response')
  }
  const ignored = new Set(config.ignoreGhsas ?? [])
  const findings = []
  let excluded = 0
  for (const [name, advisories] of Object.entries(report)) {
    if (!packages[name] || !Array.isArray(advisories)) throw new Error('Invalid audit response')
    for (const advisory of advisories) {
      const ghsa = advisory.url?.match(
        /^https:\/\/github\.com\/advisories\/(GHSA-[a-z0-9-]+)$/,
      )?.[1]
      if (
        !ghsa ||
        typeof advisory.title !== 'string' ||
        !Object.hasOwn(severityLevels, advisory.severity) ||
        typeof advisory.vulnerable_versions !== 'string' ||
        !semver.validRange(advisory.vulnerable_versions)
      )
        throw new Error(`Invalid advisory: ${name}`)
      const versions = packages[name].filter((version) =>
        semver.satisfies(version, advisory.vulnerable_versions, { includePrerelease: true }),
      )
      if (!versions.length || severityLevels[advisory.severity] < severityLevels.high) continue
      if (ignored.has(ghsa)) {
        excluded++
        continue
      }
      findings.push({ name, versions, ...advisory, ghsa })
    }
  }
  return {
    exitCode: findings.length ? 1 : 0,
    findings,
    excluded,
    packageCount: Object.values(packages).reduce((total, versions) => total + versions.length, 0),
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const lockfile = YAML.parse(await readFile('pnpm-lock.yaml', 'utf8'))
    const manifest = JSON.parse(await readFile('package.json', 'utf8'))
    const result = await auditProduction(lockfile, manifest.pnpm?.auditConfig, fetch)
    for (const finding of result.findings) {
      process.stderr.write(
        `${finding.severity.toUpperCase()} ${finding.name}@${finding.versions.join(', ')}: ${finding.title}\n${finding.url}\n`,
      )
    }
    process.stdout.write(
      `Production audit: ${result.packageCount} package versions, ${result.findings.length} high/critical findings, ${result.excluded} existing exclusions.\n`,
    )
    process.exitCode = result.exitCode
  } catch (error) {
    process.stderr.write(`Production audit could not complete: ${error.message}\n`)
    process.exitCode = 2
  }
}
