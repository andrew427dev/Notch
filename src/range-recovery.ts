import {calculate} from './engine.ts'
import type {Saved} from './records.ts'

// Older releases could persist a valid scorecard whose final conversion exceeds
// the engine's safe integer range. It remains readable as an unfinished archive.
export function storedRoundReport(round: Saved) {
  try {
    return calculate(round)
  } catch (error) {
    if (round.final || !round.engine || !(error instanceof Error) || error.message !== '환산 범위') throw error
    // Re-run all rules with the same engine and no conversion. Other data
    // errors must still reject import, and the original snapshot stays intact.
    calculate({...round, rules:{...round.rules, rate:0}})
    return null
  }
}

export function makeRangeRecoveryCopy(source: Saved): Saved {
  if (storedRoundReport(source) !== null) throw Error('환산 범위를 확인해야 하는 미확정 기록만 복구할 수 있습니다.')
  const copy = structuredClone(source)
  copy.id = crypto.randomUUID()
  copy.previous = source.id
  copy.revision = 0
  copy.rules.rate = 0
  delete copy.preset
  const suffix = ' · 환산 복구'
  let title = ''
  for (const char of source.title) {
    if (title.length + char.length + suffix.length > 80) break
    title += char
  }
  copy.title = title.trimEnd() + suffix
  return copy
}
