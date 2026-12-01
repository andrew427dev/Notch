import {createHash} from 'node:crypto'
import {mkdir, readFile, readdir, writeFile} from 'node:fs/promises'
import {join} from 'node:path'

const stage = process.argv[2]
const evidence = process.env.EVIDENCE
const origin = 'https://notch-ave.pages.dev/'
await mkdir(evidence, {recursive: true})
const report = {url: origin, assets: {}, errors: [], matchingManifestsAtTestCommit: []}
for (const [asset, resource] of [['index.html', ''], ['sw.js', 'sw.js']]) {
  try {
    // Match the production asset verifier: use the canonical root without redirects.
    const response = await fetch(origin + resource, {
      cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(15000)
    })
    if (response.status !== 200) throw Error('HTTP ' + response.status)
    report.assets[asset] = createHash('sha256').update(new Uint8Array(await response.arrayBuffer())).digest('hex')
  } catch (error) {
    report.errors.push(asset + ': ' + (error.cause?.code || error.message))
  }
}
if (!report.errors.length) {
  for (const file of (await readdir('docs/releases')).filter(name => name.endsWith('.json'))) {
    const item = JSON.parse(await readFile(join('docs/releases', file), 'utf8'))
    if (item.appUrl === origin && Object.entries(report.assets).every(([k, v]) => item.assets?.[k] === v))
      report.matchingManifestsAtTestCommit.push({release: item.release, source: item.source})
  }
}
if (stage === 'after') {
  try {
    const before = JSON.parse(await readFile(join(evidence, 'before-release.json'), 'utf8'))
    if (before.errors.length || ['index.html','sw.js'].some(key => !report.assets[key] || report.assets[key] !== before.assets[key]))
      report.errors.push('Could not establish identical production fingerprints across the run.')
  } catch (error) {
    report.errors.push('Before-run evidence unavailable: ' + error.message)
  }
}
console.log(JSON.stringify(report, null, 2))
await writeFile(join(evidence, stage + '-release.json'), JSON.stringify(report, null, 2) + '\n')
if (report.errors.length) process.exitCode = 1
