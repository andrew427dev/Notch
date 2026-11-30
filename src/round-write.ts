import {calculate} from './engine.ts'
import {storedRoundReport} from './range-recovery.ts'
import type {Library, Saved} from './records.ts'

// Called inside the IndexedDB transaction. Throwing here aborts both the write
// and its checkpoint, so no saved score can make its round impossible to reopen.
export function validateRoundChanges<T>(library: Library, mutate: (draft: Library) => T, restoring = false): T {
  const revisions = new Map(library.rounds.map(round => [round, round.revision]))
  const result = mutate(library)
  if (result !== false) {
    for (const round of library.rounds) {
      if (revisions.has(round) && revisions.get(round) === round.revision) continue
      if (restoring && !revisions.has(round)) storedRoundReport(round)
      else calculate(round)
    }
  }
  return result
}

export function insertRoundOnce(library: Library, round: Saved): boolean {
  if (library.rounds.some(saved => saved.id === round.id)) return false
  library.rounds.push(round)
  return true
}
