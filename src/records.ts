import {storedRoundReport} from './range-recovery.ts'
import {parseBackupJson} from './backup-reader.ts'
import {QUICK_ENGINE} from './quick-engine.ts'
import { calculate, validateRules } from './engine.ts'
import type { Round, Rules } from './engine.ts'
// A real ID may already end in ~1, and a 200-character ID is truncated
// when we append a suffix. Retain the full source on new conflict copies.
type MergeIdentity={id:string,mergeSourceId?:string}
export type Preset=MergeIdentity & {name:string,revisions:{version:number,rules:Rules}[],deleted:boolean,favorite?:boolean}
export type Saved=Round & MergeIdentity & {environment?:'field'|'screen',assists?:Record<string,{mulligans:number,gimme:boolean,autoHoleOut:boolean}>,title:string,date:string,revision:number,previous?:string,preset?:{id:string,version:number},engine:string,final?:ReturnType<typeof calculate>,events:{hole:number,seat:number,before:number|null,after:number|null,source:string}[]}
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
export function copyPresetName(name:string){
  const suffix=' 복사'
  let prefix=''
  for(const char of name){
    if(prefix.length+char.length+suffix.length>80)break
    prefix+=char
  }
  return prefix.trimEnd()+suffix
}
export function setScore(round:Saved,hole:number,seat:number,value:number|null,source='manual'){
  if(round.final)throw Error('확정본은 정정 사본으로 수정하세요.')
  if(!round.scores[hole]||!round.players[seat])throw Error('선수 또는 홀 오류')
  if(value!==null&&(!Number.isInteger(value)||value<1||value>99))throw Error('1~99 사이 타수를 입력하세요.')
  const before=round.scores[hole][seat],q=round.quick
  if(q){
    const key=hole+'-'+seat
    // A manually confirmed par must stay fixed when the course par changes.
    // An explicit clear remains blank, even if no score had been entered yet.
    if(before===value&&q.autoPar[key]&&source==='default-par')return
    const changed=key in q.autoPar||(value===null?!q.blocked[key]:key in q.blocked)
    if(before===value&&!changed)return
    delete q.autoPar[key]
    if(value===null)q.blocked[key]=true
    else delete q.blocked[key]
    if(before!==value)q.applied=false
  }else if(before===value)return
  round.events.push({hole,seat,before,after:value,source});round.scores[hole][seat]=value;round.revision++
}
// A correction family has a single settlement unit. Never turn a quick
// round into a points round by repairing a dangling preset or engine.
export function checkRoundKind(round:Saved,previous?:Saved){
  if(typeof round.engine!=='string'||!round.engine.trim())throw Error('라운드의 계산 엔진 버전을 확인할 수 없습니다. 원래 버전이 기록된 백업을 선택하세요.')
  if((round.engine===QUICK_ENGINE)!==(round.quick!==undefined))throw Error('간편 정산 형식과 계산 엔진이 일치하지 않습니다.')
  if(round.quick!==undefined&&round.preset!==undefined)throw Error('간편 정산에 포인트 프리셋을 연결할 수 없습니다.')
  if(previous&&(previous.quick!==undefined)!==(round.quick!==undefined))throw Error('원본과 정정본은 같은 정산 단위를 사용해야 합니다.')
  // Names, titles and scores can be corrected. The date, course length and
  // ordered player IDs identify the same game even in older backups.
  if(previous&&(round.date!==previous.date||round.holes.length!==previous.holes.length||
    (round.environment&&previous.environment&&round.environment!==previous.environment)||
    round.players.length!==previous.players.length||round.players.some((p,i)=>p.id!==previous.players[i].id)))
    throw Error('정정본과 원본의 날짜·환경·홀 수·선수 구성이 다릅니다. 백업의 정정 연결을 확인하세요.')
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
  const copy=structuredClone(round);copy.id=crypto.randomUUID();copy.previous=round.id;delete copy.final;delete copy.mergeSourceId
  copy.revision=0;return copy
}
export const presetFile=(p:Preset)=>({format:'golf-ledger-preset',schemaVersion:1,name:p.name,rules:structuredClone(p.revisions.at(-1)!.rules)})
export function exportBackup(db:Library){return JSON.stringify({format:'golf-ledger',schemaVersion:1,data:forStorage(db)},null,2)}
const object=(v:unknown):v is Record<string,unknown>=>v!==null&&typeof v==='object'&&!Array.isArray(v)
const text=(v:unknown,max:number):v is string=>typeof v==='string'&&v.trim().length>0&&v.length<=max
// IDs are used in hash routes and conflict-copy aliases. A slash or escaped
// delimiter can otherwise produce an imported record that cannot be reopened.
const recordId=(v:unknown):v is string=>typeof v==='string'&&/^[A-Za-z0-9._~-]{1,200}$/.test(v)
const revision=(v:unknown)=>Number.isSafeInteger(v)&&Number(v)>=0
function unique(ids:unknown[]){return ids.every(recordId)&&new Set(ids).size===ids.length}
// A round's own rule snapshot remains authoritative after replacing a library.
export function roundWithVerifiedPreset(round:Saved,preset:Preset|undefined):Saved{
  const ref=round.preset
  if(ref===undefined)return round
  if(!object(ref)||!recordId(ref.id)||!Number.isSafeInteger(ref.version)||ref.version<1)throw Error('프리셋 참조 형식')
  const version=preset?.revisions[ref.version-1]
  if(preset?.id===ref.id&&version?.version===ref.version&&sameJson(version.rules,round.rules))return round
  const copy={...round}
  delete copy.preset
  return copy
}
export function repairPresetLinks(rounds:Saved[],presets:Preset[]){
  const byId=new Map(presets.map(p=>[p.id,p]))
  let count=0
  const repaired=rounds.map(round=>{
    if(round.preset===undefined)return round
    const checked=roundWithVerifiedPreset(round,byId.get(round.preset?.id))
    if(checked!==round)count++
    return checked
  })
  return {rounds:count?repaired:rounds,count}
}
// JSON object field order has no meaning. Array order, numbers and missing keys do.
export function sameJson(a:unknown,b:unknown):boolean{
  if(a===b)return true
  if(Array.isArray(a)||Array.isArray(b))return Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((v,i)=>sameJson(v,b[i]))
  if(!object(a)||!object(b))return false
  const keys=Object.keys(a)
  return keys.length===Object.keys(b).length&&keys.every(key=>Object.hasOwn(b,key)&&sameJson(a[key],b[key]))
}
// Keep the original ID for the first entry and retain every duplicate's scores,
// events and frozen ledger. Never guess which parent a correction referenced.
export function repairDuplicateRounds(rounds:Saved[]){
  const occupied=new Set<string>(), duplicates=new Set<string>()
  for(const r of rounds){
    if(!recordId(r.id))throw Error('라운드 ID 형식을 확인하세요.')
    if(occupied.has(r.id))duplicates.add(r.id)
    occupied.add(r.id)
  }
  if(!duplicates.size)return {rounds,count:0}
  if(rounds.some(r=>r.previous&&duplicates.has(r.previous)))
    throw Error('중복 ID를 참조하는 정정 사본이 있어 자동 복구할 수 없습니다. 원본 JSON을 별도로 보관하고 복사본에서 해당 라운드 ID와 정정 사본의 previous를 확인하세요.')
  const seen=new Set<string>(),nextNumber=new Map<string,number>()
  let count=0
  const repaired=rounds.map(r=>{
    if(!seen.has(r.id)){seen.add(r.id);return r}
    let n=nextNumber.get(r.id)??1, id:string
    do{
      const suffix='~'+n++
      id=r.id.slice(0,200-suffix.length)+suffix
    }while(occupied.has(id))
    nextNumber.set(r.id,n);occupied.add(id);count++
    return {...r,id}
  })
  return {rounds:repaired,count}
}
function validDate(v:unknown):v is string{
  if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v))return false
  const date=new Date(v+'T00:00:00Z')
  return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===v
}
export type BackupRepairNotice=(duplicateRounds:number,detachedPresets:number)=>void
export function parseBackup(raw:string,onRepair?:BackupRepairNotice):Library{
  return validateBackup(parseBackupJson(raw),onRepair)
}
export function validateBackup(o:unknown,onRepair?:BackupRepairNotice):Library{
  if(!object(o)||o.format!=='golf-ledger'||o.schemaVersion!==1||!object(o.data)||o.data.version!==1||!Array.isArray(o.data.presets)||!Array.isArray(o.data.rounds)||!revision(o.data.revision))throw Error('지원하지 않는 백업 형식입니다.')
  const d=fromStorage({...o.data} as unknown as Library)
  if(!d.presets.every(object)||!d.rounds.every(object))throw Error('기록 형식을 확인하세요.')
  if(!unique(d.presets.map(p=>p.id)))throw Error('프리셋 ID 형식 또는 중복을 확인하세요.')
  const repaired=repairDuplicateRounds(d.rounds)
  d.rounds=repaired.rounds
  const roundIndex=new Map(d.rounds.map(r=>[r.id,r]))
  for(const p of d.presets){if(!text(p.name,80)||!Array.isArray(p.revisions)||!p.revisions.length||typeof p.deleted!=='boolean'||(p.favorite!==undefined&&typeof p.favorite!=='boolean'))throw Error('프리셋 형식')
    p.revisions.forEach((v,i)=>{if(!object(v)||v.version!==i+1)throw Error('프리셋 버전');validateRules(v.rules as Rules)})}
  for(const r of d.rounds){
    if(!text(r.title,80)||!validDate(r.date)||!Array.isArray(r.events)||!revision(r.revision))throw Error('라운드 이름·날짜·변경 기록 형식을 확인하세요.')
    if(r.previous!==undefined&&!recordId(r.previous))throw Error('정정 원본 ID 형식')
    if(r.environment!==undefined&&!['field','screen'].includes(r.environment))throw Error('환경 값')
    if(r.assists!==undefined&&!object(r.assists))throw Error('스크린 기록 형식')
    if(r.concessions!==undefined&&(!object(r.concessions)||Object.values(r.concessions).some(v=>!object(v))))throw Error('컨시드 기록 형식')
    if(r.final!==undefined&&!object(r.final))throw Error('확정 장부 형식')
    checkRoundKind(r,r.previous?roundIndex.get(r.previous):undefined)
    const checked=storedRoundReport(r)
    if(r.players.some(p=>!text(p.name,40)))throw Error('선수 이름 형식')
    if(r.assists)for(const [key,a] of Object.entries(r.assists)){
      const [h,seat]=key.split('-').map(Number)
      if(!object(a)||r.environment!=='screen'||key!==h+'-'+seat||!r.holes[h]||!r.players[seat]||!Number.isInteger(a.mulligans)||a.mulligans<0||a.mulligans>99||typeof a.gimme!=='boolean'||typeof a.autoHoleOut!=='boolean')throw Error('스크린 기록 형식')
    }
    for(const event of r.events){
      if(!object(event)||!Number.isInteger(event.hole)||!Number.isInteger(event.seat)||!r.holes[event.hole as number]||!r.players[event.seat as number]||!text(event.source,1024))throw Error('점수 변경 기록 형식')
      for(const value of [event.before,event.after])if(value!==null&&(!Number.isInteger(value)||Number(value)<1||Number(value)>99))throw Error('점수 변경 기록 타수')
    }
    if(r.previous&&!roundIndex.has(r.previous))throw Error('원본 라운드 누락')
    if(r.final){if(!checked||!r.final.complete||!checked.complete||r.final.totals.length!==r.players.length||r.final.totals.reduce((a,b)=>a+b,0)!==0)throw Error('확정 장부 손상')
      if(!sameJson(r.final,checked))throw Error('확정 장부 검산 오류')}
  }
  const verified=new Set<string>()
  for(const r of d.rounds){
    const path=new Set<string>()
    let parent:Saved|undefined=r
    while(parent&&!verified.has(parent.id)){
      if(path.has(parent.id))throw Error('정정판 참조 순환')
      path.add(parent.id);parent=parent.previous?roundIndex.get(parent.previous):undefined
    }
    for(const id of path)verified.add(id)
  }
  const links=repairPresetLinks(d.rounds,d.presets)
  if(repaired.count||links.count)onRepair?.(repaired.count,links.count)
  // Only the schema's envelope fields may be copied into the live library.
  return {version:1,revision:d.revision,presets:d.presets,rounds:links.rounds}
}
function mergeSource({id,mergeSourceId}:MergeIdentity){
  if(!recordId(mergeSourceId))return id
  const suffix=/~[1-9][0-9]*$/.exec(id)?.[0]
  return suffix&&id===mergeSourceId.slice(0,200-suffix.length)+suffix?mergeSourceId:id
}
// 0.4.0 compares the *whole* record on repeat import. Keep provenance in
// a schema-1 extension outside the payload both on disk and in JSON files.
// The app still uses the original 0.4.2 shape in memory, including previews.
type Origin={kind:'preset'|'round',id:string,sourceId:string}
type StoredLibrary=Library & {mergeRevision?:number,mergeOrigins?:Origin[],[key:`mergeOrigins${number}`]:Origin[]|undefined}
// The 0.4.0 streaming reader skips at most 1,000,000 characters per
// unknown field. Leave room for two 200-character IDs and indentation.
const originsPerPage=1500
export function forStorage(db:Library):StoredLibrary{
  const mergeOrigins:Origin[]=[]
  function pack<T extends MergeIdentity>(items:T[],kind:Origin['kind']):T[]{
    if(!Array.isArray(items)||!items.some(item=>item?.mergeSourceId!==undefined))return items
    return items.map(item=>{
      if(!item||item.mergeSourceId===undefined||!recordId(item.id))return item
      const sourceId=mergeSource(item)
      if(sourceId===item.id)return item
      mergeOrigins.push({kind,id:item.id,sourceId})
      const copy={...item}
      delete copy.mergeSourceId
      return copy
    })
  }
  const presets=pack(db.presets,'preset'),rounds=pack(db.rounds,'round')
  if(!mergeOrigins.length)return db
  const packed:StoredLibrary={...db,presets,rounds,mergeOrigins:mergeOrigins.slice(0,originsPerPage),mergeRevision:db.revision}
  for(let i=originsPerPage;i<mergeOrigins.length;i+=originsPerPage)
    packed[`mergeOrigins${i/originsPerPage}`]=mergeOrigins.slice(i,i+originsPerPage)
  return packed
}
export function fromStorage(stored:StoredLibrary):Library{
  if(stored.mergeOrigins===undefined&&stored.mergeRevision===undefined)return stored
  const {mergeOrigins,mergeRevision,...db}=stored
  const pages=[mergeOrigins]
  for(let n=1;Object.hasOwn(db,`mergeOrigins${n}`);n++){
    pages.push(db[`mergeOrigins${n}`])
    delete db[`mergeOrigins${n}`]
  }
  // An older app can replace all records yet leave the extension in IDB.
  // Ignore such stale or invalid hints and route unproven copies to review.
  if(mergeRevision!==db.revision||!Array.isArray(db.presets)||!Array.isArray(db.rounds))return db
  const refs={preset:new Map<string,string>(),round:new Map<string,string>()}
  for(const page of pages){
    if(!Array.isArray(page))return db
    for(const hint of page){
      if(!object(hint)||(hint.kind!=='preset'&&hint.kind!=='round')||!recordId(hint.id)||!recordId(hint.sourceId)||
        hint.id===hint.sourceId||mergeSource({id:hint.id,mergeSourceId:hint.sourceId})!==hint.sourceId||
        refs[hint.kind].has(hint.id))return db
      refs[hint.kind].set(hint.id,hint.sourceId)
    }
  }
  function unpack<T extends MergeIdentity>(items:T[],index:Map<string,string>):T[]{
    if(!index.size)return items
    const seen=new Set<string>()
    for(const item of items){
      if(!item||!index.has(item.id))continue
      if(seen.has(item.id)||item.mergeSourceId!==undefined)return items
      seen.add(item.id)
    }
    if(seen.size!==index.size)return items
    return items.map(item=>item&&index.has(item.id)?{...item,mergeSourceId:index.get(item.id)}:item)
  }
  return {...db,presets:unpack(db.presets,refs.preset),rounds:unpack(db.rounds,refs.round)}
}
function originalIdentity<T extends MergeIdentity>(item:T){
  const id=mergeSource(item)
  if(id===item.id)return item
  const original={...item,id}
  delete original.mergeSourceId
  return original
}
export function mergeBackup(base:Library,incoming:Library,keepSuspected=false){
  const next=structuredClone(base),presetIds=new Map<string,string>(),roundIds=new Map<string,string>()
  let added=0,skipped=0,conflicts=0
  const suspectedRounds:Saved[]=[]
  function collection<T extends MergeIdentity>(target:T[],source:T[],equal:(a:T,b:T)=>boolean|'suspect',review?:(item:T)=>void){
    const existing=new Map(target.map(item=>[item.id,item]))
    // A returning backup may send our original under the other device's
    // alias. Index only known copies, keeping unrelated records out of lookup.
    const aliases=new Map<string,T[]>(),used=new Set<string>()
    for(const item of target){
      const root=mergeSource(item)
      if(root===item.id)continue
      if(!aliases.has(root))aliases.set(root,[])
      aliases.get(root)!.push(item)
    }
    const reuse=(item:T)=>{used.add(item.id);skipped++;return item.id}
    // An alias may represent only one incoming record, and must never take
    // the original ID of another (including an ID repaired during parsing).
    const bySourceId=new Map(source.map(item=>[item.id,item]))
    const reserved=new Set(bySourceId.keys())
    // Do not spend an ambiguous match on a sibling whose proven copy may
    // occur later in the same backup. Alternating restores would keep
    // inventing new conflicts for that displaced record.
    const origins=new Set<string>(),multiple=new Set<string>()
    if(review)for(const item of source){
      const id=mergeSource(item)
      if(origins.has(id))multiple.add(id)
      origins.add(id)
    }
    return (item:T)=>{
      // Prefer any proven match. An old unmarked copy is only a suggestion
      // and can be reused solely after the user opts in for this preview.
      let candidate:T|undefined
      const match=(prior:T,compared:T,expected:T,unmarked=false)=>{
        if(used.has(prior.id))return false
        const result=equal(compared,expected)
        if(result==='suspect'||(unmarked&&result===true))candidate??=prior
        return result===true&&!unmarked
      }
      const direct=existing.get(item.id)
      if(direct&&match(direct,direct,item))return reuse(direct)
      const original=originalIdentity(item)
      if(original!==item){
        const root=existing.get(original.id)
        if(root&&match(root,root,original))return reuse(root)
      }
      for(const alias of aliases.get(original.id)??[]){
        if(match(alias,originalIdentity(alias),original))return reuse(alias)
      }
      let id=item.id
      if(direct){
        for(let n=1;;n++){
          const suffix='~'+n
          id=original.id.slice(0,200-suffix.length)+suffix
          if(reserved.has(id)||used.has(id))continue
          const prior=existing.get(id)
          if(!prior)break
          // Older aliases may instead be genuine IDs or repaired duplicates.
          // Even an identical game needs consent. A truncated prefix alone
          // cannot identify a source, so do not offer to coalesce it.
          if(prior.mergeSourceId!==undefined)continue
          if(review&&id!==original.id+suffix)continue
          if(match(prior,prior,{...item,id},!!review))return reuse(prior)
        }
      }
      // Reverse direction: an older backup contains R (e.g. draft) AND
      // R~1 (the returning final), while this device still owns R (final).
      // Never infer kinship from a suffix alone or consume an exact sibling.
      if(review&&item.mergeSourceId===undefined){
        const rootId=item.id.replace(/~[1-9][0-9]*$/,'')
        const sibling=rootId!==item.id?bySourceId.get(rootId):undefined
        const root=existing.get(rootId)
        if(sibling&&root&&!multiple.has(rootId)&&root.mergeSourceId===undefined){
          const expected={...item,id:rootId}
          if(!equal(sibling,expected))match(root,root,expected,true)
        }
      }
      // An unmarked alias outside the incoming IDs cannot be a sibling's
      // proven match, even when that sibling points at the same original.
      if(candidate&&review&&(!multiple.has(original.id)||
        (candidate.mergeSourceId===undefined&&candidate.id!==original.id&&!bySourceId.has(candidate.id)))){
        review(item)
        if(keepSuspected)return reuse(candidate)
      }
      reserved.add(id)
      const copy=structuredClone(id===item.id?item:{...item,id,mergeSourceId:original.id})
      used.add(id);target.push(copy);added++
      if(id!==item.id)conflicts++
      return id
    }
  }
  // A favorite is a local preference, not a separate revision of a rule.
  // Full replacement still imports all preferences exactly as backed up.
  const addPreset=collection(next.presets,incoming.presets,(a,b)=>
    sameJson({...a,favorite:undefined},{...b,favorite:undefined}))
  for(const preset of incoming.presets)presetIds.set(preset.id,addPreset(preset))
  const linkedPresets=new Map(next.presets.map(p=>[p.id,p]))
  const sourceRounds=new Map(incoming.rounds.map(r=>[r.id,r]))
  const addRound=collection(next.rounds,incoming.rounds,(a,b)=>{
    if(!a.preset||!b.preset||a.preset.id===b.preset.id)return sameJson(a,b)
    // Two devices can edit a preset after a round was saved. Ignore only
    // the assigned alias of the same verified historical rule. The resolved
    // parent, event history, engine, ledger and all other fields still match.
    if(a.preset.version!==b.preset.version)return false
    const left=linkedPresets.get(a.preset.id),right=linkedPresets.get(b.preset.id)
    if(!left||!right)return false
    const localOrigin=mergeSource(left),incomingOrigin=mergeSource(right)
    const proven=localOrigin===incomingOrigin
    if(!proven){
      // An old device may be either the receiver or sender of a backup.
      // Require the full suffix and evidence of the colliding original.
      // A returned alias may already be present on both sides. Never use
      // it if the incoming archive maps that ID to a different preset.
      const possibleAlias=(alias:Preset,origin:string)=>alias.mergeSourceId===undefined&&
        alias.id.startsWith(origin)&&/^~[1-9][0-9]*$/.test(alias.id.slice(origin.length))
      const localCopy=incomingOrigin!==right.id&&(!presetIds.has(left.id)||presetIds.get(left.id)===left.id)&&possibleAlias(left,incomingOrigin)
      const returningCopy=presetIds.has(localOrigin)&&possibleAlias(right,localOrigin)
      if(!localCopy&&!returningCopy)return false
    }
    if(roundWithVerifiedPreset(a,left)!==a||roundWithVerifiedPreset(b,right)!==b)return false
    if(!sameJson({...a,preset:{...a.preset,id:b.preset.id}},b))return false
    return proven||'suspect'
  },item=>suspectedRounds.push(sourceRounds.get(item.id)!))
  for(const round of incoming.rounds){
    if(roundIds.has(round.id))continue
    const path:Saved[]=[],visiting=new Set<string>()
    let current=round
    while(!roundIds.has(current.id)){
      if(visiting.has(current.id))throw Error('정정판 참조 순환')
      visiting.add(current.id);path.push(current)
      if(!current.previous)break
      const parent=sourceRounds.get(current.previous)
      if(!parent)throw Error('정정 원본 누락')
      current=parent
    }
    for(const r of path.reverse()){
      const copy={...r}
      if(r.previous)copy.previous=roundIds.get(r.previous)
      if(r.preset)copy.preset={...r.preset,id:presetIds.get(r.preset.id)??r.preset.id}
      roundIds.set(r.id,addRound(copy))
    }
  }
  return {data:next,added,skipped,conflicts,suspected:suspectedRounds.length,suspectedRounds}
}

// Mutate only after the caller has committed to the preview. False instructs
// the storage transaction to keep both its revision and its recovery point.
export function applyBackup(target:Library,source:Library,mode:'merge'|'replace',keepSuspected=false):boolean{
  if(mode==='merge'){
    const result=mergeBackup(target,source,keepSuspected)
    if(!result.added)return false
    // Keep the previous objects, so validating pending changes does not
    // recalculate unrelated historical rounds or replace frozen records.
    for(const preset of result.data.presets.slice(target.presets.length))target.presets.push(preset)
    for(const round of result.data.rounds.slice(target.rounds.length))target.rounds.push(round)
    return true
  }
  if(sameJson(target.rounds,source.rounds)&&sameJson(target.presets,source.presets))return false
  target.rounds=source.rounds;target.presets=source.presets
  return true
}
