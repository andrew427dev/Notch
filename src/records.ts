import { calculate, validateRules } from './engine.ts'
import type { Round, Rules } from './engine.ts'
export type Preset={id:string,name:string,revisions:{version:number,rules:Rules}[],deleted:boolean,favorite?:boolean}
export type Saved=Round & {environment?:'field'|'screen',assists?:Record<string,{mulligans:number,gimme:boolean,autoHoleOut:boolean}>,id:string,title:string,date:string,revision:number,previous?:string,preset?:{id:string,version:number},engine:string,final?:ReturnType<typeof calculate>,events:{hole:number,seat:number,before:number|null,after:number|null,source:string}[]}
export type Library={version:1,revision:number,presets:Preset[],rounds:Saved[]}
export const empty=():Library=>({version:1,revision:0,presets:[],rounds:[]})
export function savePreset(db:Library,name:string,rules:Rules,id?:string){
  if(!name.trim()||name.length>80)throw Error('프리셋 이름은 1~80자입니다.')
  validateRules(rules)
  const p=id?db.presets.find(x=>x.id===id&&!x.deleted):undefined
  if(id&&!p)throw Error('프리셋을 찾을 수 없습니다.')
  const record=p??{id:crypto.randomUUID(),name:name.trim(),revisions:[],deleted:false}
  record.revisions.push({version:record.revisions.length+1,rules:structuredClone(rules)})
  record.name=name.trim();if(!p)db.presets.push(record);return record
}
export function setScore(round:Saved,hole:number,seat:number,value:number|null,source='manual'){
  if(round.final)throw Error('확정본은 정정 사본으로 수정하세요.')
  if(!round.scores[hole]||!round.players[seat])throw Error('선수 또는 홀 오류')
  if(value!==null&&(!Number.isInteger(value)||value<1||value>99))throw Error('1~99 사이 타수를 입력하세요.')
  const before=round.scores[hole][seat];if(before===value)return
  round.events.push({hole,seat,before,after:value,source});round.scores[hole][seat]=value;round.revision++
}
export function setConcession(round:Saved,gameId:string,hole:number,winner:number|null){
  if(round.final)throw Error('확정본은 정정 사본으로 수정하세요.')
  const game=round.rules.games.find(g=>g.id===gameId&&g.type==='match')
  if(!game||!Number.isInteger(hole)||hole<1||hole>round.holes.length||(winner!==null&&(!Number.isInteger(winner)||!game.pair?.includes(winner))))throw Error('컨시드 게임·홀·선수를 확인하세요.')
  // Imported identifiers must never resolve inherited object properties such
  // as __proto__. Keep both dictionary levels own-key-only before mutating.
  const all:NonNullable<Saved['concessions']>=Object.assign(Object.create(null),round.concessions??{})
  const values:Record<number,number>=Object.assign(Object.create(null),Object.hasOwn(all,gameId)?all[gameId]:{})
  if(winner===null)delete values[hole];else values[hole]=winner
  all[gameId]=values;round.concessions=all;round.revision++
}
export function finalize(round:Saved){
  if(round.final)return
  const result=calculate(round);if(!result.complete)throw Error('모든 홀의 점수를 확인하세요.')
  round.final=structuredClone(result);round.engine=result.engine;round.revision++
}
export function correction(round:Saved):Saved{
  if(!round.final)throw Error('확정본만 정정할 수 있습니다.')
  const copy=structuredClone(round);copy.id=crypto.randomUUID();copy.previous=round.id;delete copy.final
  copy.revision=0;return copy
}
export const presetFile=(p:Preset)=>({format:'golf-ledger-preset',schemaVersion:1,name:p.name,rules:structuredClone(p.revisions.at(-1)!.rules)})
export function exportBackup(db:Library){return JSON.stringify({format:'golf-ledger',schemaVersion:1,data:db},null,2)}
const object=(v:unknown):v is Record<string,unknown>=>v!==null&&typeof v==='object'&&!Array.isArray(v)
const text=(v:unknown,max:number):v is string=>typeof v==='string'&&v.trim().length>0&&v.length<=max
// IDs are used in hash routes and conflict-copy aliases. A slash or escaped
// delimiter can otherwise produce an imported record that cannot be reopened.
const recordId=(v:unknown):v is string=>typeof v==='string'&&/^[A-Za-z0-9._~-]{1,200}$/.test(v)
const revision=(v:unknown)=>Number.isSafeInteger(v)&&Number(v)>=0
function unique(ids:unknown[]){return ids.every(recordId)&&new Set(ids).size===ids.length}
function validDate(v:unknown):v is string{
  if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v))return false
  const date=new Date(v+'T00:00:00Z')
  return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===v
}
export function parseBackup(raw:string):Library{
  if(raw.length>20_000_000)throw Error('백업 파일이 너무 큽니다.')
  const o:unknown=JSON.parse(raw)
  if(!object(o)||o.format!=='golf-ledger'||o.schemaVersion!==1||!object(o.data)||o.data.version!==1||!Array.isArray(o.data.presets)||!Array.isArray(o.data.rounds)||!revision(o.data.revision))throw Error('지원하지 않는 백업 형식입니다.')
  const d=o.data as unknown as Library
  if(!d.presets.every(object)||!d.rounds.every(object))throw Error('기록 형식을 확인하세요.')
  if(!unique(d.presets.map(p=>p.id))||!unique(d.rounds.map(r=>r.id)))throw Error('기록 ID 형식 또는 중복을 확인하세요.')
  for(const p of d.presets){if(!text(p.name,80)||!Array.isArray(p.revisions)||!p.revisions.length||typeof p.deleted!=='boolean'||(p.favorite!==undefined&&typeof p.favorite!=='boolean'))throw Error('프리셋 형식')
    p.revisions.forEach((v,i)=>{if(!object(v)||v.version!==i+1)throw Error('프리셋 버전');validateRules(v.rules as Rules)})}
  for(const r of d.rounds){
    if(!text(r.title,80)||!validDate(r.date)||!Array.isArray(r.events)||!revision(r.revision))throw Error('라운드 이름·날짜·변경 기록 형식을 확인하세요.')
    if(r.previous!==undefined&&!recordId(r.previous))throw Error('정정 원본 ID 형식')
    if(r.preset!==undefined&&(!object(r.preset)||!recordId(r.preset.id)||!Number.isSafeInteger(r.preset.version)||r.preset.version<1))throw Error('프리셋 참조 형식')
    if(r.environment!==undefined&&!['field','screen'].includes(r.environment))throw Error('환경 값')
    if(r.assists!==undefined&&!object(r.assists))throw Error('스크린 기록 형식')
    if(r.concessions!==undefined&&(!object(r.concessions)||Object.values(r.concessions).some(v=>!object(v))))throw Error('컨시드 기록 형식')
    if(r.final!==undefined&&!object(r.final))throw Error('확정 장부 형식')
    const checked=calculate(r)
    if(r.players.some(p=>!text(p.name,40)))throw Error('선수 이름 형식')
    if(r.assists)for(const [key,a] of Object.entries(r.assists)){
      const [h,seat]=key.split('-').map(Number)
      if(!object(a)||r.environment!=='screen'||key!==h+'-'+seat||!r.holes[h]||!r.players[seat]||!Number.isInteger(a.mulligans)||a.mulligans<0||a.mulligans>99||typeof a.gimme!=='boolean'||typeof a.autoHoleOut!=='boolean')throw Error('스크린 기록 형식')
    }
    for(const event of r.events){
      if(!object(event)||!Number.isInteger(event.hole)||!Number.isInteger(event.seat)||!r.holes[event.hole as number]||!r.players[event.seat as number]||!text(event.source,1024))throw Error('점수 변경 기록 형식')
      for(const value of [event.before,event.after])if(value!==null&&(!Number.isInteger(value)||Number(value)<1||Number(value)>99))throw Error('점수 변경 기록 타수')
    }
    if(r.previous&&!d.rounds.some(x=>x.id===r.previous))throw Error('원본 라운드 누락')
    if(r.preset&&!d.presets.find(p=>p.id===r.preset!.id)?.revisions.some(v=>v.version===r.preset!.version))throw Error('프리셋 버전 누락')
    if(r.final){if(!r.final.complete||!checked.complete||r.final.totals.length!==r.players.length||r.final.totals.reduce((a,b)=>a+b,0)!==0)throw Error('확정 장부 손상')
      if(JSON.stringify(r.final)!==JSON.stringify(checked))throw Error('확정 장부 검산 오류')}
  }
  // Only the schema's envelope fields may be copied into the live library.
  return {version:1,revision:d.revision,presets:d.presets,rounds:d.rounds}
}
export function mergeBackup(base:Library,incoming:Library){
  const next=structuredClone(base),presetIds=new Map<string,string>(),roundIds=new Map<string,string>()
  let added=0,skipped=0,conflicts=0
  function pick<T extends {id:string}>(list:T[],item:T){const old=list.find(x=>x.id===item.id)
    if(!old)return item.id
    if(JSON.stringify(old)===JSON.stringify(item))return old.id
    let n=1
    while(true){const suffix='~'+n,alias=item.id.slice(0,200-suffix.length)+suffix,match=list.find(x=>x.id===alias);if(!match||JSON.stringify({...match,id:item.id})===JSON.stringify(item))return alias;n++}
  }
  for(const p of incoming.presets){const id=pick(next.presets,p);presetIds.set(p.id,id);if(next.presets.some(v=>v.id===id)){skipped++;continue}
    next.presets.push({...structuredClone(p),id});added++;if(id!==p.id)conflicts++}
  const visiting=new Set<string>()
  function addRound(r:Saved){
    if(roundIds.has(r.id))return
    if(visiting.has(r.id))throw Error('정정판 참조 순환')
    visiting.add(r.id);const c=structuredClone(r)
    if(c.previous){const parent=incoming.rounds.find(x=>x.id===c.previous);if(!parent)throw Error('정정 원본 누락');addRound(parent);c.previous=roundIds.get(parent.id)}
    if(c.preset)c.preset.id=presetIds.get(c.preset.id)??c.preset.id
    const id=pick(next.rounds,c);roundIds.set(c.id,id);if(next.rounds.some(x=>x.id===id))skipped++
    else{next.rounds.push({...c,id});added++;if(id!==c.id)conflicts++}visiting.delete(r.id)
  }
  incoming.rounds.forEach(addRound);return {data:next,added,skipped,conflicts}
}
