import assert from 'node:assert/strict'
import test from 'node:test'
import {checkScope} from '../scripts/pr-check-scope.mjs'

test('the required PR check distinguishes documentation, configuration and application changes', () => {
  for (const [paths, candidate, config] of [
    [[], false, false],
    [['README.md', 'docs/ROADMAP.md'], false, false],
    [['docs/releases/v016-notch.json', 'published-e2e/records.spec.ts'], false, true],
    [['src/app.tsx', 'docs/ROADMAP.md'], true, false],
    [['src/new\nname.ts', 'package-lock.json'], true, true],
    [['.github/workflows/pr-validation.yml', 'scripts/pr-check-scope.mjs'], true, true],
    [['e2e/history-lineage.spec.ts'], true, true],
    [['e2e/install/Tests/Install.swift'], false, true]
  ]) assert.deepEqual(checkScope(paths), {candidate, config}, paths.join(', '))
})
