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
function unique(ids:string[]){return ids.every(id=>typeof id==='string'&&id.length>0)&&new Set(ids).size===ids.length}
export function parseBackup(raw:string):Library{
  if(raw.length>20_000_000)throw Error('백업 파일이 너무 큽니다.')
  const o=JSON.parse(raw), d:Library=o.data
  if(o.format!=='golf-ledger'||o.schemaVersion!==1||d?.version!==1||!Array.isArray(d.presets)||!Array.isArray(d.rounds))throw Error('지원하지 않는 백업 형식입니다.')
  if(!unique(d.presets.map(p=>p.id))||!unique(d.rounds.map(r=>r.id)))throw Error('중복 ID')
  for(const p of d.presets){if(!p.name?.trim()||!p.revisions.length||typeof p.deleted!=='boolean')throw Error('프리셋 형식')
    p.revisions.forEach((v,i)=>{if(v.version!==i+1)throw Error('프리셋 버전');validateRules(v.rules)})}
  for(const r of d.rounds){
    if(r.environment!==undefined&&!['field','screen'].includes(r.environment))throw Error('환경 값')
    if(r.assists)for(const [key,a] of Object.entries(r.assists)){
      const [h,seat]=key.split('-').map(Number)
      if(r.environment!=='screen'||key!==h+'-'+seat||!r.holes[h]||!r.players[seat]||!Number.isInteger(a.mulligans)||a.mulligans<0||a.mulligans>99||typeof a.gimme!=='boolean'||typeof a.autoHoleOut!=='boolean')throw Error('스크린 기록 형식')
    }
    const checked=calculate(r)
    if(!r.title?.trim()||!r.date||!Array.isArray(r.events)||!Number.isSafeInteger(r.revision))throw Error('라운드 형식')
    if(r.previous&&!d.rounds.some(x=>x.id===r.previous))throw Error('원본 라운드 누락')
    if(r.preset&&!d.presets.find(p=>p.id===r.preset!.id)?.revisions.some(v=>v.version===r.preset!.version))throw Error('프리셋 버전 누락')
    if(r.final){if(!r.final.complete||!checked.complete||r.final.totals.length!==r.players.length||r.final.totals.reduce((a,b)=>a+b,0)!==0)throw Error('확정 장부 손상')
      if(JSON.stringify(r.final)!==JSON.stringify(checked))throw Error('확정 장부 검산 오류')}
  }
  return d
}
export function mergeBackup(base:Library,incoming:Library){
  const next=structuredClone(base),presetIds=new Map<string,string>(),roundIds=new Map<string,string>()
  let added=0,skipped=0,conflicts=0
  function pick<T extends {id:string}>(list:T[],item:T){const old=list.find(x=>x.id===item.id)
    if(!old)return item.id
    if(JSON.stringify(old)===JSON.stringify(item))return old.id
    let n=1
    while(true){const alias=item.id+'~'+n,match=list.find(x=>x.id===alias);if(!match||JSON.stringify({...match,id:item.id})===JSON.stringify(item))return alias;n++}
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
