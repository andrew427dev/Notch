import type {Saved} from './records.ts'

// Scores, pars and handicaps can be re-read at the same coordinates. A new
// game, course length or roster needs a fresh check of the original card.
export function photoMappingChanges(before:Saved,after:Saved){
  const changes:string[]=[]
  if(before.title!==after.title)changes.push('경기명')
  if(before.date!==after.date)changes.push('경기 날짜')
  if(before.environment!==after.environment)changes.push('경기 장소')
  if(before.engine!==after.engine)changes.push('정산 방식')
  if(before.holes.length!==after.holes.length)changes.push('홀 수')
  if(before.players.length!==after.players.length||before.players.some((p,i)=>
    after.players[i].id!==p.id||after.players[i].name!==p.name
  ))changes.push('선수 구성')
  return changes
}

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
