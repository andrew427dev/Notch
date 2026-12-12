import {sameJson,type Saved,type Library,type Preset} from './records.ts'
import type {Rules} from './engine.ts'
import {storedRoundReport} from './range-recovery.ts'
export {roundFamilies} from './statistics.ts'

export const APP_VERSION='0.4.0 · 간편 원화 정산과 고급 포인트 게임'
export const defaultQuickRates={unit:1000,birdie:5000,near:5000,handicap:500} as const
export const settlementLabel=(round:Saved)=>round.quick?'간편 · 원화':'고급 · 포인트'
export const localDate=(date=new Date())=>new Intl.DateTimeFormat('sv-SE',{year:'numeric',month:'2-digit',day:'2-digit'}).format(date)
const gameNames:Record<string,string>={stroke:'스트로크',skins:'스킨스',match:'매치플레이',nassau:'나소',stableford:'스테이블포드'}
export const triggerNames:Record<string,string>={lowTie:'공동 최저타',birdie:'버디 이하',double:'더블보기 이상',manual:'지정 홀',allTie:'전원 동타',threeTie:'3명 이상 동타',triple:'트리플보기 이상'}
export const firstMissing=(r:Saved)=>r.scores.findIndex(row=>row.includes(null))
export function currentHole(round:Saved,positions:Record<string,number>){
  const saved=Object.hasOwn(positions,round.id)?positions[round.id]:undefined
  const hole=Number.isInteger(saved)&&Number(saved)>=0?Number(saved):Math.max(0,firstMissing(round))
  return Math.max(0,Math.min(hole,round.holes.length-1))
}
// Capture the recovered hole before editing; later score writes must not select a new hole.
export function rememberHole(round:Saved,positions:Record<string,number>){
  const hole=currentHole(round,positions)
  return Object.hasOwn(positions,round.id)&&positions[round.id]===hole?positions:{...positions,[round.id]:hole}
}
export const roundComplete=(r:Saved)=>!!r.final||storedRoundReport(r)?.complete===true
export function roundStatus(r:Saved){
  if(r.final)return '확정'
  const result=storedRoundReport(r)
  if(!result)return '환산 범위 확인 필요'
  return result.complete?(r.previous?'정정 완료 · 확정 전':'입력 완료 · 확정 전'):r.previous?'정정 중':'입력 중'
}
export const completedHoles=(r:Saved)=>r.scores.filter(row=>row.every(v=>v!==null)).length

// Reserve the removed half in the setup draft, never silently reset a retained hole.
export function resizeCourse(holes:Saved['holes'],reserve:Saved['holes'],count:number){
  const all=Array.from({length:18},(_,i)=>({...(holes[i]??reserve[i]??{par:4,si:i+1})}))
  return {holes:all.slice(0,count),reserve:all}
}
export function setupErrors(round:Saved){
  const errors:Record<string,string>={}
  if(!round.title.trim())errors.title='코스 이름을 입력하세요.'
  if(!/^\d{4}-\d{2}-\d{2}$/.test(round.date)||!Number.isFinite(Date.parse(round.date+'T00:00:00Z'))||new Date(round.date+'T00:00:00Z').toISOString().slice(0,10)!==round.date)errors.date='유효한 라운드 날짜를 입력하세요.'
  round.players.forEach((p,i)=>{
    if(!p.name.trim())errors['name-'+i]=`${i+1}번 선수 이름을 입력하세요.`
    if(!Number.isInteger(p.handicap)||p.handicap< -108||p.handicap>108)errors['handicap-'+i]=`${i+1}번 선수 핸디는 −108~108 사이 정수입니다.`
  })
  round.holes.forEach((h,i)=>{
    if(!Number.isInteger(h.par)||h.par<3||h.par>6)errors['par-'+i]=`${i+1}번 홀 파는 3~6 사이 정수입니다.`
    if(!Number.isInteger(h.si)||h.si<1||h.si>round.holes.length)errors['si-'+i]=`${i+1}번 홀 난도는 1~${round.holes.length} 사이입니다.`
    else if(round.holes.some((other,j)=>j!==i&&other.si===h.si))errors['si-'+i]=`${i+1}번 홀 난도 ${h.si}이 다른 홀과 같습니다. 서로 다른 난도를 지정하세요.`
  })
  return errors
}
export function replacementImpact(current:Library,incoming:Library){
  const rounds=new Map(incoming.rounds.map(r=>[r.id,r]))
  const presets=new Map(incoming.presets.map(p=>[p.id,p]))
  return {
    removedRounds:current.rounds.filter(r=>!rounds.has(r.id)),
    changedRounds:current.rounds.filter(r=>rounds.has(r.id)&&!sameJson(rounds.get(r.id),r)),
    removedPresets:current.presets.filter(p=>!presets.has(p.id)),
    changedPresets:current.presets.filter(p=>presets.has(p.id)&&!sameJson(presets.get(p.id),p))
  }
}
export function readableReason(text:string,rules:Rules,kind:'entry'|'note'='entry'){
  let result=text
  // Engine notes prefix a game ID with ' · '. Operands in ordinary ledger
  // reasons are never IDs; replacing arbitrary substrings corrupts numbers.
  const game=kind==='note'?rules.games.map((g,i)=>({g,i})).sort((a,b)=>b.g.id.length-a.g.id.length).find(({g})=>text.startsWith(g.id+' · ')):undefined
  if(game)result=`${gameNames[game.g.type]} ${game.i+1} · `+text.slice(game.g.id.length+3)
  const bonus=/^파 대비 -?\d+ · 보너스 \d+ · (.+)$/.exec(text)
  const owner=kind==='entry'&&bonus?rules.games.findIndex(g=>g.id===bonus[1]):-1
  if(owner>=0)result=text.slice(0,-rules.games[owner].id.length)+`${gameNames[rules.games[owner].type]} ${owner+1}`
  for(const [key,label] of Object.entries(triggerNames))result=result.replace(new RegExp('\\b'+key+'\\b','g'),label)
  for(const [key,label] of Object.entries({carry:'다음 홀 이월',void:'소멸',split:'분배'}))result=result.replace(new RegExp('\\b'+key+'\\b','g'),label)
  return result
}
export function ruleChanges(before:Rules|undefined,after:Rules){
  if(!before)return ['처음 저장한 룰']
  const labels:Partial<Record<keyof Rules,string>>={games:'게임·기준 포인트',basis:'총타/네트 기준',after:'후핸디',factors:'배판 조건',combine:'중복 배수',maxFactor:'최대 배수',bonus:'보너스',tie:'스킨스 동점',last:'마지막 홀 동점',holeCap:'홀 한도',roundCap:'라운드 한도',playerCap:'선수 한도',rate:'결과 환산값'}
  const changed=Object.entries(labels).filter(([key])=>JSON.stringify(before[key as keyof Rules])!==JSON.stringify(after[key as keyof Rules])).map(([,label])=>label)
  return changed.length?changed:['룰 값 동일 · 이름 또는 저장 이력 변경']
}
export const presetFilename=(p:Preset)=>'Notch-'+p.name.replace(/[<>:"/\\|?*\u0000-\u001f]/g,'-').slice(0,60)+'-v'+p.revisions.length+'.json'
export function friendlyError(error:unknown){
  const e=error as {name?:string,message?:string}
  if(e?.name==='QuotaExceededError')return '기기의 저장 공간이 부족해 저장하지 못했습니다. 입력 내용을 유지한 채 공간을 확보한 후 다시 저장하세요.'
  if(['SecurityError','InvalidStateError','NotAllowedError'].includes(e?.name??''))return '이 브라우저에서 기록 저장소를 열지 못했습니다. 사이트 저장 허용 여부를 확인한 뒤 다시 시도하세요. 기존 사이트 데이터는 삭제하지 마세요.'
  const message=e?.message??String(error)
  const hint:Record<string,string>={'단위':'게임의 기준 포인트는 0~1,000,000 사이 정수로 입력하세요.','대결 선수':'서로 다른 참가 선수 2명을 선택하세요.','시작 홀':'후핸디 시작 홀을 현재 라운드 범위 안에서 선택하세요.','전후반 필요':'전반 차이로 후반에 배정하는 후핸디는 18홀에서 사용할 수 있습니다.','포인트 설정':'보너스와 환산값은 0~1,000,000 사이 정수로 입력하세요.','배판 개수':'배판 조건은 최대 12개까지 설정할 수 있습니다.','게임 수':'게임은 1~12개까지 설정할 수 있습니다.','나소는 18홀':'나소는 전반·후반·전체를 비교하는 18홀 게임입니다. 라운드를 18홀로 바꾸거나 나소를 제외하세요.','구간 기준':'전반·후반·전체 기준 포인트를 0~1,000,000 사이 정수로 입력하세요.','후핸디 상한':'후반 최대 차감 타수는 0~108 사이 정수로 입력하세요.','지정 홀':'배판을 적용할 홀 번호를 현재 라운드 범위 안에서 쉼표로 구분해 입력하세요.','프리셋 이름':'프리셋 이름을 입력하세요.'}
  return hint[message]??message
}
