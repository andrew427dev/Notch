// node --experimental-strip-types scripts/verify-quick-independent.mjs [uint32 seed]
// Synthetic complete rounds only. No device, network, database or user data.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {defaults} from '../src/engine.ts'
import {quickReport} from '../src/quick-engine.ts'
import {previewQuickRates, saveQuickRates} from '../src/quick-rates.ts'
import {holeDraft, previewQuick, quickScope, saveQuickHole} from '../src/quick-score.ts'
import {empty, finalize} from '../src/records.ts'
import {validateRoundChanges} from '../src/round-write.ts'
import {finalRoundsForStats} from '../src/statistics.ts'

const read = path => readFileSync(new URL('../' + path, import.meta.url))
const sha256 = data => createHash('sha256').update(data).digest('hex')
const sources = [
  'engine', 'engine-v1-0', 'engine-v1', 'engine-v2-0', 'engine-v2-1', 'quick-engine',
  'quick-rates', 'quick-score', 'range-recovery', 'records', 'round-write', 'statistics'
].map(name => 'src/' + name + '.ts')
const hashes = () => Object.fromEntries(sources.map(path => [path, sha256(read(path))]))
const sourceFiles = hashes()
const scriptSha256 = sha256(readFileSync(new URL(import.meta.url)))
const inputs = createHash('sha256')
const seed = Number(process.argv[2] ?? 20261213)
assert.ok(process.argv.length <= 3 && process.argv[2] !== '' && Number.isInteger(seed) &&
  seed >= 0 && seed <= 0xffffffff, 'Expected one optional unsigned 32-bit seed')

// Mulberry32. Random correction UUIDs are deliberately excluded from the input digest.
let state = seed
function random(limit) {
  state = (state + 0x6d2b79f5) >>> 0
  let t = Math.imul(state ^ (state >>> 15), 1 | state)
  t ^= t + Math.imul(t ^ (t >>> 7), 61 | t)
  return Math.floor(((t ^ (t >>> 14)) >>> 0) * limit / 2 ** 32)
}

const lengths = [3, 6, 9, 18]
const sizes = [2, 3, 4, 5, 6, 7, 8]
const samples = 100
const standard = {unit:1000, birdie:5000, near:5000, handicap:500}
const rateKeys = Object.keys(standard)
const flatRate = amount => Object.fromEntries(rateKeys.map(key => [key, amount]))
const zero = flatRate(0), maximum = flatRate(9_999_999)
const counts = {
  original:0, repriced:0, corrected:0, ratePreviews:0, holePreviews:0,
  originalsPreserved:0, singleFinals:0, edits:{nearest:0, par:0, score:0},
  standard:0, zero:0, maximum:0, handicapApplied:0, doubledHoles:0, holes:0, entries:0
}

function fixture(n, length, trial) {
  const profiles = [standard, zero, maximum, standard, maximum, zero]
  const rates = profiles[trial % 10] ?? Object.fromEntries(rateKeys.map(k => [k, random(10_000_000)]))
  const changed = [zero, maximum, standard, maximum, zero, standard][trial % 10] ??
    Object.fromEntries(rateKeys.map(k => [k, (rates[k] + 1 + random(9_999_999)) % 10_000_000]))
  assert.ok(rateKeys.every(k => changed[k] !== rates[k]))
  const players = Array.from({length:n}, (_, i) => ({id:'p' + i, name:'P' + (i+1), handicap:0}))
  const holes = Array.from({length}, (_, h) => ({par:3 + random(3), si:h+1}))
  const kind = ['nearest', 'par', 'score'][trial % 3]
  const h = random(length)
  if (kind === 'nearest' || (kind === 'par' && trial % 2)) holes[h].par = 3
  const nearest = {}, autoPar = {}
  const scores = holes.map(({par}, i) => {
    if (par === 3 && random(2)) nearest[i] = players[random(n)].id
    return players.map((_, s) => {
      // Ties, extreme spreads and overlapping triggers supplement the seeded draws.
      if (trial === 2) return s === 0 ? 1 : 99
      if (trial === 3) return s === 0 ? par - 1 : 99
      const value = trial === 0 ? par :
        [1, par-2, par-1, par, par, par+1, par+2, par+3, 99, 1+random(99)][random(10)]
      if (value === par && random(2)) autoPar[i+'-'+s] = true
      return value
    })
  })
  if (kind === 'par') {
    // The first player's default E must follow the edit. Explicit par stays fixed.
    scores[h][0] = scores[h][1] = holes[h].par
    autoPar[h+'-0'] = true
    delete autoPar[h+'-1']
  }
  const applied = rates.handicap > 0 && (trial === 2 || random(2) === 1)
  const round = {
    engine:'quick-1.0', id:'root', title:'Synthetic', date:'2026-12-13', revision:0, events:[],
    players, holes, scores, rules:defaults(),
    quick:{...rates, applied, nearest, autoPar, blocked:{}}
  }
  return {round, changed, h, kind}
}

const sum = xs => xs.reduce((a,b) => a+b, 0n)
const plus = (a,b) => a.map((x,i) => x+b[i])
// Each player's net from a linear per-opponent payout is N*x - sum(x).
// The oracle uses only input data and integer sums, never pairwise transactions.
function oracle({players, scores, holes, quick:q}) {
  const n = BigInt(players.length)
  function net(values, rate) {
    const total = sum(values)
    return values.map(x => (n*x - total) * rate)
  }
  const gross = players.map((_, s) => sum(scores.map(row => BigInt(row[s]))))
  const adjustments = net(gross, BigInt(q.handicap))
  let before = players.map(() => 0n), triggers = 0
  const rows = holes.map(({par}, h) => {
    const factor = triggers ? 2 : 1
    const actual = scores[h]
    const birdies = actual.map(x => BigInt(x === par-1))
    const strokes = actual.map((x,i) => BigInt(x) - birdies[i])
    const winners = players.map(player => BigInt(par === 3 && q.nearest[h] === player.id))
    const stroke = net(strokes, -BigInt(q.unit) * BigInt(factor))
    const birdie = net(birdies, BigInt(q.birdie))
    const near = net(winners, BigInt(q.near))
    const delta = plus(plus(stroke, birdie), near)
    before = plus(before, delta)
    const prior = triggers
    triggers = actual.filter(x => x === par-1 || x >= ({3:5, 4:7, 5:8})[par]).length
    return {factor, prior, triggers, strokes, stroke, birdie, near, delta, through:before}
  })
  const totals = q.applied ? plus(before, adjustments) : before
  return {rows, gross, adjustments, before, totals}
}

function verify(input, report, stage) {
  const {players, holes, quick:q} = input
  const expected = oracle(input)
  assert.equal(report.complete, true)
  assert.equal(report.through, holes.length)
  assert.equal(report.audit.length, holes.length)
  assert.equal(report.nextFactor, 1)
  assert.deepEqual(report.nextReasons, [])
  for (const field of ['gross', 'adjustments', 'before', 'totals']) {
    assert.ok(report[field].every(Number.isSafeInteger))
    assert.deepEqual(report[field].map(BigInt), expected[field], field)
  }
  assert.deepEqual(report.converted, report.totals)
  assert.equal(sum(expected.totals), 0n)
  const zeros = () => players.map(() => 0n)
  const ledger = holes.map(() => ({stroke:zeros(), birdie:zeros(), near:zeros()}))
  const after = zeros()
  for (const {game, hole, points, from, to} of report.entries) {
    assert.ok(Number.isSafeInteger(points) && points > 0 && from !== to && players[from] && players[to])
    if (game === 'after') assert.ok(q.applied && hole === holes.length)
    else assert.ok(ledger[hole-1] && Object.hasOwn(ledger[hole-1], game))
    const balances = game === 'after' ? after : ledger[hole-1][game]
    balances[from] -= BigInt(points)
    balances[to] += BigInt(points)
  }
  assert.deepEqual(after, q.applied ? expected.adjustments : zeros())
  for (const [h, row] of expected.rows.entries()) {
    const audit = report.audit[h]
    assert.equal(audit.hole, h+1)
    assert.equal(audit.factor, row.factor)
    assert.equal(audit.triggers.length, row.prior)
    assert.equal(audit.discarded.length, h+1 === holes.length ? row.triggers : 0)
    assert.deepEqual(audit.net.map(BigInt), row.strokes)
    for (const game of ['stroke', 'birdie', 'near']) assert.deepEqual(ledger[h][game], row[game], game)
    if (row.factor === 2) counts.doubledHoles++
  }
  counts[stage]++
  counts.holes += holes.length
  counts.entries += report.entries.length
  if (q.applied) counts.handicapApplied++
  for (const [name, profile] of Object.entries({standard, zero, maximum})) {
    if (rateKeys.every(key => q[key] === profile[key])) counts[name]++
  }
  return expected
}

// Edit an independent copy of the expected inputs, not the app's saved round.
function edit(round, h, kind) {
  const {holes, scores, quick:q, players} = round
  if (kind === 'nearest') {
    const other = players.filter(p => p.id !== q.nearest[h])
    if (q.nearest[h] && random(2)) delete q.nearest[h]
    else q.nearest[h] = other[random(other.length)].id
  } else if (kind === 'par') {
    holes[h].par = 3 + (holes[h].par - 3 + 1 + random(2)) % 3
    if (holes[h].par !== 3) delete q.nearest[h]
    players.forEach((_, s) => {
      if (q.autoPar[h+'-'+s]) scores[h][s] = holes[h].par
    })
    q.applied = false
  } else {
    const s = random(players.length)
    scores[h][s] = 1 + (scores[h][s] + random(98)) % 99
    delete q.autoPar[h+'-'+s]
    q.applied = false
  }
  return {
    par:holes[h].par, nearest:q.nearest[h] ?? '',
    values:scores[h].map((score,s) => q.autoPar[h+'-'+s] ? 'E' : String(score))
  }
}

function run(n, length, trial) {
  const {round, changed, h, kind} = fixture(n, length, trial)
  const source = structuredClone(round)
  finalize(source)
  verify(round, source.final, 'original')
  const snapshot = structuredClone(source)
  const db = {...empty(), rounds:[source]}
  const expected = structuredClone(round)
  Object.assign(expected.quick, changed, {applied:round.quick.applied && changed.handicap > 0})
  const prices = previewQuickRates(source, changed)
  assert.equal(prices.changed, true)
  assert.deepEqual(prices.quick, expected.quick)
  assert.deepEqual(source, snapshot)
  const child = validateRoundChanges(db, lib => saveQuickRates(lib, structuredClone(snapshot), changed))
  assert.notEqual(child.id, source.id)
  assert.equal(child.previous, source.id)
  assert.equal(child.final, undefined)
  assert.deepEqual(db.rounds, [snapshot, child])
  for (const key of ['players','scores','holes','events','quick']) assert.deepEqual(child[key], expected[key])
  assert.deepEqual(finalRoundsForStats(db.rounds), [source])
  const repriced = quickReport(child)
  verify(expected, repriced, 'repriced')
  assert.deepEqual(prices.report, repriced)
  counts.ratePreviews++

  const draft = edit(expected, h, kind)
  inputs.update(JSON.stringify({round, changed, h, kind, draft}) + '\n')
  const unchanged = structuredClone(child)
  const preview = previewQuick(child, h, draft)
  assert.deepEqual(child, unchanged)
  assert.equal(preview.applied, expected.quick.applied)
  validateRoundChanges(db, () => saveQuickHole(child, h, draft))
  assert.deepEqual(holeDraft(child, h), draft)
  for (const key of ['players','scores','holes','quick']) assert.deepEqual(child[key], expected[key])
  validateRoundChanges(db, () => finalize(child))
  const result = verify(expected, child.final, 'corrected')
  assert.deepEqual(preview.report, child.final)
  assert.deepEqual(preview.delta.map(BigInt), result.rows[h].delta)
  assert.deepEqual(quickScope(preview, 'hole').amounts.map(BigInt), result.rows[h].delta)
  assert.deepEqual(quickScope(preview, 'through').amounts.map(BigInt), result.rows[h].through)
  assert.deepEqual(quickScope(preview, 'total').amounts.map(BigInt), result.totals)
  counts.holePreviews++
  counts.edits[kind]++
  assert.deepEqual(db.rounds, [snapshot, child])
  counts.originalsPreserved++
  assert.deepEqual(finalRoundsForStats(db.rounds), [child])
  assert.deepEqual(finalRoundsForStats([child, source]), [child])
  counts.singleFinals++
}

for (const n of sizes) for (const length of lengths) for (let trial = 0; trial < samples; trial++) {
  try {
    run(n, length, trial)
  } catch (cause) {
    throw new Error(`seed=${seed} players=${n} holes=${length} trial=${trial}`, {cause})
  }
}
const cases = sizes.length * lengths.length * samples
for (const key of ['original','repriced','corrected','originalsPreserved','singleFinals','ratePreviews','holePreviews']) {
  assert.equal(counts[key], cases, key)
}
assert.deepEqual(hashes(), sourceFiles, 'Source changed during verification')
assert.equal(sha256(readFileSync(new URL(import.meta.url))), scriptSha256)
console.log(JSON.stringify({
  version:JSON.parse(read('package.json')).version, engine:'quick-1.0', node:process.version,
  seed, sizes, lengths, samplesPerCombination:samples,
  states:counts.original + counts.repriced + counts.corrected, counts,
  inputsSha256:inputs.digest('hex'), scriptSha256,
  sourceSha256:sha256(JSON.stringify(sourceFiles)), sourceFiles
}, null, 2))
