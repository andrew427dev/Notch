import {defaults, type Round, type Entry, type calculate} from './engine.ts'

// Amounts are integer won. This version has no exchange rate or points caps.
export const QUICK_ENGINE = 'quick-1.0'
export type Quick = {
  unit: number
  birdie: number
  near: number
  handicap: number
  applied: boolean
  nearest: Record<number, string> // zero-based hole → stable player ID
  autoPar: Record<string, boolean> // zero-based "hole-seat" → follows future par edits
  blocked: Record<string, boolean> // cleared or unreviewed, never fill implicitly
}
export type QuickReport = ReturnType<typeof calculate> & {
  before: number[]
  adjustments: number[]
  gross: number[]
  nextFactor: number
  nextReasons: string[]
}

function check(ok: unknown, message: string): asserts ok {
  if (!ok) throw Error(message)
}
const dict = (x: unknown): x is Record<string, unknown> =>
  x !== null && typeof x === 'object' && !Array.isArray(x)
const integer = (v: number, min: number, max: number) =>
  Number.isSafeInteger(v) && v >= min && v <= max

// Compare the exact neutral snapshot, allowing reordered keys in a JSON backup.
function matches(value: unknown, expected: unknown): boolean {
  if (value === expected) return true
  if (Array.isArray(expected)) {
    return Array.isArray(value) && value.length === expected.length &&
      expected.every((item, i) => matches(value[i], item))
  }
  return dict(value) && dict(expected) &&
    Object.keys(value).length === Object.keys(expected).length &&
    Object.keys(expected).every(key => Object.hasOwn(value, key) && matches(value[key], expected[key]))
}

function validate(round: Round): Quick {
  const {players, holes, scores, quick} = round
  check(round.engine === QUICK_ENGINE && dict(quick), '간편 정산 정보와 계산 엔진을 확인하세요.')
  check(matches(round.rules, defaults()) &&
    (round.concessions === undefined || matches(round.concessions, {})),
    '간편 정산에는 추가 포인트 규칙을 함께 적용할 수 없습니다.')
  check(Array.isArray(players) && integer(players.length, 2, 8), '간편 정산은 2~8명까지 지원합니다.')
  check(Array.isArray(holes) && [3, 6, 9, 18].includes(holes.length) &&
    Array.isArray(scores) && scores.length === holes.length, '간편 정산의 홀 수를 확인하세요.')
  check([quick.unit, quick.birdie, quick.near, quick.handicap].every(v => integer(v, 0, 9_999_999)),
    '금액은 0~9,999,999원 사이 정수로 입력하세요.')
  check(typeof quick.applied === 'boolean' && (!quick.applied || quick.handicap > 0),
    '경기 후 핸디캡 적용 설정을 확인하세요.')
  check(dict(quick.nearest) && dict(quick.autoPar) && dict(quick.blocked), '점수의 입력 상태를 확인하세요.')
  const ids = new Set<string>(), names = new Set<string>()
  for (const p of players) {
    check(p && typeof p.id === 'string' && p.id.trim() && !ids.has(p.id), '선수 ID를 확인하세요.')
    check(typeof p.name === 'string' && p.name.trim() && p.name.length <= 40 &&
      !names.has(p.name.trim()), '선수 이름은 중복 없이 1~40자로 입력하세요.')
    check(p.handicap === 0, '간편 정산에서는 경기 후 핸디캡만 사용합니다.')
    ids.add(p.id)
    names.add(p.name.trim())
  }
  const ranks = new Set<number>()
  for (const [h, hole] of holes.entries()) {
    check(hole && integer(hole.par, 3, 5), '간편 정산은 파3~5에서 지원합니다.')
    check(integer(hole.si, 1, holes.length) && !ranks.has(hole.si), '홀 난도를 확인하세요.')
    ranks.add(hole.si)
    const row = scores[h]
    check(Array.isArray(row) && row.length === players.length, '홀별 선수 수를 확인하세요.')
    for (const v of row) check(v === null || integer(v, 1, 99), '타수는 1~99 사이 정수로 입력하세요.')
  }
  for (const [key, id] of Object.entries(quick.nearest)) {
    const h = Number(key)
    check(integer(h, 0, holes.length - 1) && key === String(h) && holes[h].par === 3 && ids.has(id),
      '파3 니어리스트 선수를 확인하세요.')
  }
  for (const flags of [quick.autoPar, quick.blocked]) {
    for (const [key, enabled] of Object.entries(flags)) {
      const [h, seat] = key.split('-').map(Number)
      check(typeof enabled === 'boolean' && key === h + '-' + seat &&
        integer(h, 0, holes.length - 1) && integer(seat, 0, players.length - 1),
        '타수 입력 위치를 확인하세요.')
      if (enabled) check(scores[h][seat] === (flags === quick.autoPar ? holes[h].par : null),
        '자동 파 또는 미확인 표시가 실제 타수와 다릅니다.')
    }
  }
  return quick
}

export function quickReport(round: Round): QuickReport {
  const q = validate(round)
  const {players, scores, holes} = round
  const totals = players.map(() => 0)
  const adjustments = players.map(() => 0)
  const gross = players.map((_, i) => scores.reduce((sum, row) => sum + (row[i] ?? 0), 0))
  const entries: Entry[] = []
  const audit: QuickReport['audit'] = []
  let nextFactor = 1
  let nextReasons: string[] = []

  function pay(hole: number, from: number, to: number, points: number, game: string, reason: string) {
    if (points === 0) return
    check(points > 0 && Number.isSafeInteger(points), '간편 정산 금액 범위를 확인하세요.')
    totals[from] -= points
    totals[to] += points
    entries.push({hole, from, to, points, game, reason})
  }

  for (const [h, row] of scores.entries()) {
    if (row.some(v => v === null)) break
    const actual = row as number[]
    const par = holes[h].par
    const factor = nextFactor
    const triggers = nextReasons
    const net = actual.map(v => v === par - 1 ? v - 1 : v)
    const reasons: string[] = []
    const threshold = par === 3 ? 5 : par + 3
    for (let a = 0; a < players.length; a++) {
      for (let b = a + 1; b < players.length; b++) {
        const diff = net[a] - net[b]
        pay(h + 1, diff > 0 ? a : b, diff > 0 ? b : a, Math.abs(diff) * q.unit * factor,
          'stroke', '정산 타차 ' + Math.abs(diff) + ' × ' + q.unit + '원 × ' + factor + '배')
      }
    }
    for (const [seat, v] of actual.entries()) {
      const birdie = v === par - 1
      const near = q.nearest[h] === players[seat].id
      if (birdie) reasons.push(players[seat].name + ' 버디')
      if (v >= threshold) reasons.push(players[seat].name + ' 파' + par + ' ' + v + '타')
      for (let other = 0; other < players.length; other++) {
        if (seat === other) continue
        if (birdie) pay(h + 1, other, seat, q.birdie, 'birdie', '버디 보너스')
        if (near) pay(h + 1, other, seat, q.near, 'near', '니어리스트 보너스')
      }
    }
    const last = h === holes.length - 1
    nextReasons = last ? [] : reasons
    nextFactor = nextReasons.length ? 2 : 1
    audit.push({hole: h + 1, factor, triggers, net, carry: {}, discarded: last ? reasons : [],
      notes: nextReasons.length ? ['다음 홀 2배 · ' + reasons.join(', ')] : []})
  }

  const before = totals.slice()
  const complete = audit.length === holes.length
  check(!q.applied || complete, '경기 후 핸디캡은 모든 홀을 입력한 뒤 적용할 수 있습니다.')
  // Preview the adjustment without changing the actual ledger until opted in.
  if (complete && q.handicap) {
    for (let a = 0; a < players.length; a++) for (let b = a + 1; b < players.length; b++) {
      const diff = gross[a] - gross[b]
      const amount = diff * q.handicap
      adjustments[a] += amount
      adjustments[b] -= amount
      if (q.applied) pay(holes.length, diff > 0 ? b : a, diff > 0 ? a : b,
        Math.abs(amount), 'after', '경기 후 핸디캡 ' + Math.abs(diff) + '타 × ' + q.handicap + '원')
    }
  }
  check(totals.reduce((a, b) => a + b, 0) === 0 && totals.every(Number.isSafeInteger),
    '간편 정산 장부가 일치하지 않습니다.')
  return {engine: QUICK_ENGINE, through: audit.length, complete, entries, totals,
    converted: totals.slice(), audit, stable: {}, before, adjustments, gross, nextFactor, nextReasons}
}
