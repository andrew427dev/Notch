import test from 'node:test'
import assert from 'node:assert/strict'
import {calculate, defaults, ENGINE} from '../src/engine.ts'
import {QUICK_ENGINE, quickReport} from '../src/quick-engine.ts'
import {empty, finalize, correction, parseBackup, exportBackup} from '../src/records.ts'

function round(count = 4, length = 3) {
  return {
    id:'quick-test', title:'간편 정산', date:'2026-12-12', revision:0, events:[],
    engine:QUICK_ENGINE, rules:defaults(),
    players:Array.from({length:count}, (_, i) => ({
      id:'player-' + i, name:'ABCDEFGH'[i], handicap:0
    })),
    holes:Array.from({length}, (_, h) => ({par:4, si:h + 1})),
    scores:Array.from({length}, () => Array(count).fill(4)),
    quick:{unit:1000, birdie:5000, near:5000, handicap:500,
      applied:false, nearest:{}, autoPar:{}, blocked:{}}
  }
}

function example() {
  const r = round()
  r.holes[1].par = 3
  r.holes[2].par = 5
  r.scores = [[3,4,4,4], [3,3,3,5], [5,6,5,5]]
  r.quick.nearest[1] = r.players[1].id
  return r
}

test('quick: three-hole correction removes next double, full match adjustment uses raw scores only', () => {
  const r = example()
  const draft = structuredClone(r)
  const first = calculate(r)
  assert.deepEqual(r, draft)
  assert.deepEqual(first, quickReport(r))
  assert.deepEqual(first.audit.map(a => a.factor), [1,2,2])
  assert.deepEqual(first.audit[0].net, [2,4,4,4])
  assert.deepEqual(first.before, [22000,6000,-6000,-22000])
  assert.deepEqual(first.totals, first.before)
  assert.deepEqual(first.adjustments, [-3000,1000,-1000,3000])
  assert.equal(first.entries.some(e => e.game === 'after'), false)
  r.scores[1][3] = 4
  const fixed = calculate(r)
  assert.deepEqual(fixed.audit.map(a => a.factor), [1,2,1])
  assert.deepEqual(fixed.gross, [11,13,12,13])
  assert.deepEqual(fixed.before, [19000,7000,-9000,-17000])
  assert.deepEqual(fixed.adjustments, [-2500,1500,-500,1500])
  r.quick.applied = true
  const settled = calculate(r)
  assert.deepEqual(settled.totals, [16500,8500,-9500,-15500])
  assert.deepEqual(settled.before, fixed.totals)
  assert.deepEqual(settled.entries.filter(e => e.game === 'after').map(e => [e.from,e.to,e.points]),
    [[0,1,1000],[0,2,500],[0,3,1000],[2,1,500],[2,3,500]])
  assert.deepEqual(calculate(r), settled)
  r.quick.applied = false
  assert.deepEqual(calculate(r), fixed)
})

test('quick: only exact birdies and par-specific thresholds trigger one double', () => {
  for (const [par, threshold] of [[3,5],[4,7],[5,8]]) {
    const r = round()
    r.holes[0].par = par
    r.scores[1][0] = null
    for (const [stroke, factor] of [[par,1],[par-1,2],[par-2,1],[threshold-1,1],[threshold,2],[99,2]]) {
      r.scores[0] = [stroke,par,par,par]
      const result = calculate(r)
      assert.equal(result.nextFactor, factor)
      assert.equal(result.nextReasons.length, factor-1)
      assert.equal(result.audit[0].net[0], stroke === par-1 ? stroke-1 : stroke)
    }
    r.scores[0] = [par-1,par-1,threshold,threshold]
    assert.equal(calculate(r).nextFactor, 2)
    assert.equal(calculate(r).nextReasons.length, 4)
  }
  const r = round()
  r.scores[0] = [3,4,4,4]
  r.scores[1] = [3,4,4,4]
  r.scores[2] = [7,4,4,4]
  const out = calculate(r)
  assert.deepEqual(out.audit.map(h => h.factor), [1,2,2])
  assert.deepEqual(out.audit[1].triggers, ['A 버디'])
  assert.deepEqual(out.audit[2].discarded, ['A 파4 7타'])
  assert.equal(out.nextFactor, 1)
  assert.deepEqual(out.nextReasons, [])
  const received = h => out.entries.filter(e => e.hole === h && e.to === 0).reduce((s,e) => s+e.points, 0)
  assert.equal(received(1), 21000)
  assert.equal(received(2), 27000)
})

test('quick: nearest follows player ID, remains separate from a simultaneous birdie, and can be absent', () => {
  const r = round()
  r.holes[1].par = 3
  r.scores[0] = [4,4,4,7]
  r.scores[1] = [3,3,2,4]
  r.quick.nearest[1] = r.players[2].id
  r.players[2].name = '새 이름'
  const report = calculate(r)
  for (const game of ['near','birdie']) {
    assert.deepEqual(report.entries.filter(e => e.game === game).map(e => [e.to,e.from,e.points]),
      [[2,0,5000],[2,1,5000],[2,3,5000]])
  }
  delete r.quick.nearest[1]
  const without = calculate(r)
  assert.deepEqual(report.totals.map((v,i) => v-without.totals[i]), [-5000,-5000,15000,-5000])
})

test('quick: a gap stops settlement, even when later scores are valid', () => {
  const r = example()
  r.scores[1][3] = null
  r.quick.blocked['1-3'] = true
  r.quick.autoPar['0-2'] = true
  const out = calculate(r)
  assert.equal(out.through, 1)
  assert.equal(out.complete, false)
  assert.deepEqual(out.totals, [21000,-7000,-7000,-7000])
  assert.deepEqual(out.gross, [11,13,12,9])
  assert.deepEqual(out.adjustments, [0,0,0,0])
  assert.equal(out.nextFactor, 2)
  assert.throws(() => finalize(r))
  r.quick.applied = true
  assert.throws(() => calculate(r), /모든 홀/)
})

test('quick: invalid versions, settings, and inconsistent input sources are rejected', () => {
  const invalid = [
    r => delete r.quick, r => delete r.engine, r => r.engine = ENGINE, r => r.engine = '1.0.0',
    r => r.engine = 'quick-2.0', r => r.rules.rate = 1000, r => r.rules.games.push({type:'skins'}),
    r => r.concessions = {stroke:{}}, r => r.quick.nearest[1] = 'B',
    r => r.quick.nearest[2] = 'player-0', r => r.quick.nearest['01'] = 'player-0',
    r => r.quick.nearest[1] = ['player-0','player-1'], r => r.quick.nearest = [],
    r => r.quick.autoPar['0-0'] = true, r => r.quick.blocked['0-2'] = true,
    r => r.quick.blocked['0-2'] = 'no', r => r.quick.blocked['0-3-x'] = false,
    r => r.quick.autoPar['8-1'] = true, r => delete r.quick.blocked,
    r => r.holes[0].par = 6, r => r.holes[0].si = 3, r => r.scores[2][3] = 0,
    r => r.scores[2][3] = 100, r => r.scores[2][3] = 1.5, r => r.scores[1].pop(),
    r => r.players[1].name = ' A ', r => r.players[1].id = 'player-0',
    r => r.players[2].handicap = 1, r => r.quick.applied = 1, r => r.quick.unit = '1000',
    r => r.quick.birdie = 0.5, r => r.quick.near = 10000000, r => r.quick.handicap = -1
  ]
  for (const mutate of invalid) {
    const r = example()
    mutate(r)
    assert.throws(() => calculate(r), String(mutate))
    assert.throws(() => parseBackup(exportBackup({...empty(),rounds:[r]})), String(mutate))
  }
  for (const r of [round(1), round(9), round(4,5)]) assert.throws(() => calculate(r))
  const off = example()
  Object.assign(off.quick, {unit:0,birdie:0,near:0,handicap:0})
  assert.deepEqual(calculate(off).entries, [])
  off.quick.applied = true
  assert.throws(() => calculate(off))
})

test('quick: original and corrected editions verify and restore alongside a legacy round', () => {
  const quick = example()
  quick.quick.applied = true
  finalize(quick)
  const copy = correction(quick)
  copy.scores[1][3] = 4
  finalize(copy)
  const legacy = round(2,9)
  legacy.engine = '2.1.1'
  legacy.id = 'standard'
  delete legacy.quick
  finalize(legacy)
  const db = {...empty(), rounds:[quick,copy,legacy]}
  assert.deepEqual(parseBackup(exportBackup(db)), db)
  assert.deepEqual(legacy.final.totals, [0,0])
  assert.equal('before' in legacy.final, false)
  quick.final.adjustments[0] += 1
  assert.throws(() => parseBackup(exportBackup(db)), /검산/)
})

// The independent oracle uses sums of all players instead of pairwise transfers.
// Check both a new card and its edit, without importing any user data.
test('quick: independent stroke, bonus and handicap equations for 2–8 players, 3/6/9/18 holes', () => {
  for (const n of [2,3,4,5,6,7,8]) for (const len of [3,6,9,18]) {
    for (const rate of [1,500,1300,9999999]) {
      const r = round(n,len)
      Object.assign(r.quick,{unit:rate,handicap:rate,birdie:rate-1,near:rate,applied:true})
      for (let h=0;h<len;h++) {
        const par = 3 + h%3
        r.holes[h].par = par
        if (par === 3) r.quick.nearest[h] = r.players[h%n].id
        r.scores[h] = r.players.map((_,s) => [par-1,par,99,1,par+2,par+3][(s+h)%6])
      }
      for (const first of [1,99]) {
        r.scores[0][0] = first
        const expected = r.players.map(()=>0), gross = expected.slice()
        let multiplier = 1
        const report = calculate(r)
        for (let h=0;h<len;h++) {
          const par = r.holes[h].par, row = r.scores[h]
          const calc = row.map(v => v === par-1 ? v-1 : v)
          const bonus = row.map((v,i) => (v===par-1 ? rate-1 : 0) + (par===3 && i===h%n ? rate : 0))
          const sum = xs => xs.reduce((a,b) => a+b,0)
          assert.equal(report.audit[h].factor, multiplier)
          for (let i=0;i<n;i++) {
            gross[i] += row[i]
            expected[i] += (sum(calc)-n*calc[i])*rate*multiplier + n*bonus[i]-sum(bonus)
          }
          multiplier = row.some(v => v === par-1 || v >= [0,0,0,5,7,8][par]) ? 2 : 1
        }
        const adj = gross.map(v => (n*v - gross.reduce((a,b)=>a+b,0))*rate)
        assert.deepEqual(report.before, expected)
        assert.deepEqual(report.adjustments, adj)
        assert.deepEqual(report.totals, expected.map((v,i) => v+adj[i]))
        assert.deepEqual(report.converted, report.totals)
        assert.equal(report.totals.reduce((a,b) => a+b), 0)
        assert.deepEqual(report.totals, r.players.map((_,i) =>
          report.entries.reduce((v,e) => v + e.points*(Number(e.to===i)-Number(e.from===i)),0)))
      }
    }
  }
})
