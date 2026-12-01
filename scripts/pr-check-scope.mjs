import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

const lightweightWorkflows = new Set([
  '.github/workflows/ios-install.yml', '.github/workflows/check-config.yml',
  '.github/workflows/verify-production.yml'
])

export function checkScope(paths) {
  const config = paths.some(path =>
    /^(?:\.github\/workflows\/|e2e\/|published-e2e\/|scripts\/|docs\/releases\/.*\.json$|playwright[^/]*\.ts$|package[^/]*\.json$)/.test(path)
  )
  const candidate = paths.some(path =>
    !path.endsWith('.md') && !path.startsWith('docs/') &&
    !path.startsWith('e2e/install/') && !path.startsWith('published-e2e/') &&
    path !== 'playwright.published.config.ts' && !lightweightWorkflows.has(path)
  )
  return {candidate, config}
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const paths = readFileSync(0, 'utf8').split('\0').filter(Boolean)
  for (const [key, value] of Object.entries(checkScope(paths))) console.log(key + '=' + value)
}
