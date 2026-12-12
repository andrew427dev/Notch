import type {Saved} from './records.ts'

// A restored round can reuse both the ID and the local revision. Include the
// data which identifies the round, maps photo cells and determines their effect.
export function photoTargetKey(round:Saved):string {
  return JSON.stringify([
    round.id, round.revision, round.title, round.date, round.previous, round.environment, round.engine,
    round.players.map(({id,name,handicap})=>[id,name,handicap]),
    round.holes.map(({par,si})=>[par,si]), round.scores, round.rules, round.concessions, round.quick
  ])
}

export function requirePhotoTarget(round:Saved|undefined, expected:string):asserts round is Saved {
  if (!round || round.final || photoTargetKey(round)!==expected)
    throw Error('라운드가 변경되었습니다. 사진을 다시 확인한 뒤 적용하세요.')
}
