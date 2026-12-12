import {calculate} from './engine.ts'
import {storedRoundReport} from './range-recovery.ts'
import {checkRoundKind,roundWithVerifiedPreset,type Library,type Saved} from './records.ts'

// Called inside the IndexedDB transaction. Throwing here aborts both the write
// and its checkpoint, so no saved score can make its round impossible to reopen.
export function validateRoundChanges<T>(library: Library, mutate: (draft: Library) => T, restoring = false): T {
  const revisions = new Map(library.rounds.map(round => [round, round.revision]))
  const result = mutate(library)
  if (result !== false) {
    let byId: Map<string, Saved> | undefined
    for (const round of library.rounds) {
      if (revisions.has(round) && revisions.get(round) === round.revision) continue
      let previous: Saved | undefined
      if (round.previous) {
        byId ??= new Map(library.rounds.map(item => [item.id, item]))
        previous = byId.get(round.previous)
        if (!previous) throw Error('원본 라운드 누락')
      }
      checkRoundKind(round, previous)
      if (restoring && !revisions.has(round)) storedRoundReport(round)
      else calculate(round)
    }
  }
  return result
}

export function insertRoundOnce(library: Library, round: Saved): boolean {
  if (library.rounds.some(saved => saved.id === round.id)) return false
  checkRoundKind(round)
  const preset=round.preset&&library.presets.find(p=>p.id===round.preset!.id)
  library.rounds.push(roundWithVerifiedPreset(round,preset))
  return true
}
